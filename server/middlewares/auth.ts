import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.ts';
import { AppError } from '../utils/errors.ts';
import { AuthRepo, BusinessRepo, type BusinessRecord, type UserRecord } from '../services/repository.ts';

export interface AuthenticatedRequest extends Request {
  user?: UserRecord;
  business?: BusinessRecord;
}

const COOKIE_NAME = 'sb_token';

export function signAuthToken(userId: string): string {
  return jwt.sign({ sub: userId }, env.JWT_SECRET, { expiresIn: '7d' });
}

export function setAuthCookie(req: Request, res: Response, token: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/',
  });
}

export function csrfProtection(req: Request, _res: Response, next: NextFunction) {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return next();
  }

  // If using Authorization Bearer header explicitly (no cookie reliance), allow
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return next();
  }

  // For cookie-authenticated mutating requests, require either custom header or same-origin check
  const requestedWith = req.headers['x-requested-with'];
  if (requestedWith === 'SmartBill') {
    return next();
  }

  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '') as string;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        return next();
      }
    } catch {
      // fall through
    }
  }

  // Allow public auth endpoints without prior cookie if content-type is json
  if (req.path.startsWith('/api/v1/auth/')) {
    return next();
  }

  return next(new AppError('CSRF validation failed. Missing X-Requested-With or matching origin.', 403, 'CSRF_ERROR'));
}

export function requireAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const cookieToken = req.cookies?.[COOKIE_NAME];
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
  const token = cookieToken || bearerToken;

  if (!token) {
    return next(new AppError('Authentication required. Please sign in.', 401, 'UNAUTHORIZED'));
  }

  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as { sub?: string };
    if (!payload?.sub) {
      return next(new AppError('Invalid session token.', 401, 'UNAUTHORIZED'));
    }
    const user = AuthRepo.findUserById(payload.sub);
    if (!user || user.status !== 'active') {
      return next(new AppError('Session expired or user inactive.', 401, 'UNAUTHORIZED'));
    }
    req.user = user;
    next();
  } catch {
    return next(new AppError('Session expired. Please sign in again.', 401, 'SESSION_EXPIRED'));
  }
}

export function requireBusiness(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
  }
  const business = BusinessRepo.findByOwnerId(req.user.id);
  if (!business) {
    return next(new AppError('Business workspace setup is required.', 403, 'ONBOARDING_REQUIRED'));
  }
  req.business = business;
  next();
}

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, code: 'RATE_LIMITED', message: 'Too many authentication attempts. Please try again shortly.' },
});

export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, code: 'AI_RATE_LIMITED', message: 'AI request limit reached. Please wait a minute before trying again.' },
});
