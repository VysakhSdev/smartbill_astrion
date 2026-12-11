import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors.ts';

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
      details: err.details,
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      code: 'VALIDATION_ERROR',
      message: err.issues.map((i) => `${i.path.join('.') || 'field'}: ${i.message}`).join('; '),
      details: err.issues,
    });
  }

  const anyErr = err as { code?: string; message?: string; status?: number };
  if (anyErr?.code === 'SQLITE_CONSTRAINT_UNIQUE' || anyErr?.code === '11000') {
    return res.status(409).json({
      success: false,
      code: 'CONFLICT',
      message: 'A record with that unique identifier already exists.',
    });
  }

  console.error('[SmartBill API Error]', err);
  return res.status(anyErr?.status || 500).json({
    success: false,
    code: 'INTERNAL_ERROR',
    message: 'An unexpected error occurred while processing your request.',
  });
}
