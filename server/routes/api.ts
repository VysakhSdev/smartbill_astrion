import { Router, type Response, type NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import {
  aiRateLimiter,
  authRateLimiter,
  clearAuthCookie,
  csrfProtection,
  requireAuth,
  requireBusiness,
  setAuthCookie,
  signAuthToken,
  type AuthenticatedRequest,
} from '../middlewares/auth.ts';
import {
  AIUsageRepo,
  AuthRepo,
  BusinessRepo,
  CustomerRepo,
  ExpenseRepo,
  InvoiceRepo,
  PaymentRepo,
  ProductRepo,
} from '../services/repository.ts';
import { getDashboardSummary, getFinancialReports } from '../services/analyticsService.ts';
import { generateInvoicePdfBuffer } from '../services/pdfService.ts';
import {
  generateBusinessSummary,
  generateLineItemDescription,
  generatePaymentReminder,
} from '../services/aiService.ts';
import { AppError, sendSuccess } from '../utils/errors.ts';
import {
  aiBusinessSummarySchema,
  aiDescriptionSchema,
  aiReminderSchema,
  businessSchema,
  businessUpdateSchema,
  changePasswordSchema,
  customerSchema,
  customerUpdateSchema,
  expenseCreateSchema,
  expenseUpdateSchema,
  forgotPasswordSchema,
  invoiceCreateSchema,
  invoiceUpdateSchema,
  loginSchema,
  paymentCreateSchema,
  productSchema,
  productUpdateSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
} from '../validators/schemas.ts';

const router = Router();

const wrap =
  (fn: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<any>) =>
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

router.use(csrfProtection);

router.get('/health', (_req, res) => {
  sendSuccess(res, { status: 'ok', timestamp: new Date().toISOString() }, 'SmartBill AI API healthy');
});

// ======================== AUTH ========================
router.post(
  '/auth/register',
  authRateLimiter,
  wrap(async (req, res) => {
    const parsed = registerSchema.parse(req.body);
    const user = await AuthRepo.createUser(parsed);
    const token = signAuthToken(user.id);
    setAuthCookie(req, res, token);
    sendSuccess(res, { user, business: null, subscription: null, token }, 'Account created successfully', 201);
  })
);

router.post(
  '/auth/login',
  authRateLimiter,
  wrap(async (req, res) => {
    const parsed = loginSchema.parse(req.body);
    const found = AuthRepo.findUserByEmail(parsed.email);
    if (!found) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }
    const valid = await bcrypt.compare(parsed.password, found.passwordHash);
    if (!valid) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }
    const user = AuthRepo.findUserById(found.id)!;
    const business = BusinessRepo.findByOwnerId(user.id);
    const subscription = business ? BusinessRepo.getSubscription(business.id) : null;
    const token = signAuthToken(user.id);
    setAuthCookie(req, res, token);
    sendSuccess(res, { user, business, subscription, token }, 'Signed in successfully');
  })
);

router.post(
  '/auth/demo',
  authRateLimiter,
  wrap(async (req, res) => {
    const workspace = req.body?.workspace === 'northstar' ? 'northstar@smartbill.ai' : 'demo@smartbill.ai';
    const found = AuthRepo.findUserByEmail(workspace);
    if (!found) {
      throw new AppError('Demo workspace not initialized.', 404, 'NOT_FOUND');
    }
    const user = AuthRepo.findUserById(found.id)!;
    const business = BusinessRepo.findByOwnerId(user.id);
    const subscription = business ? BusinessRepo.getSubscription(business.id) : null;
    const token = signAuthToken(user.id);
    setAuthCookie(req, res, token);
    sendSuccess(res, { user, business, subscription, token }, 'Signed into demo workspace');
  })
);

router.post('/auth/logout', (req, res) => {
  clearAuthCookie(req, res);
  sendSuccess(res, { loggedOut: true }, 'Signed out');
});

router.get(
  '/auth/session',
  wrap(async (req, res) => {
    const token =
      req.cookies?.sb_token ||
      (req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7).trim() : undefined);
    if (!token) {
      return sendSuccess(res, { user: null, business: null, subscription: null });
    }
    try {
      const jwt = await import('jsonwebtoken');
      const { env } = await import('../config/env.ts');
      const payload = jwt.default.verify(token, env.JWT_SECRET) as { sub?: string };
      const user = payload?.sub ? AuthRepo.findUserById(payload.sub) : null;
      if (!user || user.status !== 'active') {
        return sendSuccess(res, { user: null, business: null, subscription: null });
      }
      const business = BusinessRepo.findByOwnerId(user.id);
      const subscription = business ? BusinessRepo.getSubscription(business.id) : null;
      return sendSuccess(res, { user, business, subscription });
    } catch {
      return sendSuccess(res, { user: null, business: null, subscription: null });
    }
  })
);

router.get(
  '/auth/me',
  requireAuth,
  wrap(async (req, res) => {
    const business = BusinessRepo.findByOwnerId(req.user!.id);
    const subscription = business ? BusinessRepo.getSubscription(business.id) : null;
    sendSuccess(res, { user: req.user, business, subscription });
  })
);

router.patch(
  '/auth/profile',
  requireAuth,
  wrap(async (req, res) => {
    const parsed = updateProfileSchema.parse(req.body);
    const user = AuthRepo.updateUserProfile(req.user!.id, parsed);
    sendSuccess(res, { user }, 'Profile updated');
  })
);

router.post(
  '/auth/change-password',
  requireAuth,
  wrap(async (req, res) => {
    const parsed = changePasswordSchema.parse(req.body);
    await AuthRepo.changePassword(req.user!.id, parsed.currentPassword, parsed.newPassword);
    sendSuccess(res, { changed: true }, 'Password updated successfully');
  })
);

router.post(
  '/auth/forgot-password',
  authRateLimiter,
  wrap(async (req, res) => {
    const parsed = forgotPasswordSchema.parse(req.body);
    const result = AuthRepo.setResetToken(parsed.email);
    sendSuccess(
      res,
      {
        sent: true,
        // Returned only in non-production preview so password reset can be tested end-to-end without SMTP
        previewResetToken: process.env.NODE_ENV !== 'production' ? result?.resetToken : undefined,
      },
      'If an account exists for that email, password reset instructions have been issued.'
    );
  })
);

router.post(
  '/auth/reset-password',
  authRateLimiter,
  wrap(async (req, res) => {
    const parsed = resetPasswordSchema.parse(req.body);
    await AuthRepo.resetPassword(parsed.token, parsed.password);
    sendSuccess(res, { reset: true }, 'Password has been reset. You can now sign in.');
  })
);

// ======================== BUSINESS ========================
router.post(
  '/business',
  requireAuth,
  wrap(async (req, res) => {
    const parsed = businessSchema.parse(req.body);
    const business = BusinessRepo.createForOwner(req.user!.id, {
      ...parsed,
      onboardingCompleted: true,
    });
    const subscription = BusinessRepo.getSubscription(business.id);
    sendSuccess(res, { business, subscription }, 'Business workspace configured', 201);
  })
);

router.get(
  '/business/me',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const subscription = BusinessRepo.getSubscription(req.business!.id);
    sendSuccess(res, { business: req.business, subscription });
  })
);

router.patch(
  '/business/me',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const parsed = businessUpdateSchema.parse(req.body);
    const business = BusinessRepo.update(req.business!.id, parsed);
    sendSuccess(res, { business }, 'Business settings updated');
  })
);

// ======================== DASHBOARD ========================
router.get(
  '/dashboard/summary',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const range = typeof req.query.range === 'string' ? req.query.range : 'year';
    const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
    const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;
    const summary = getDashboardSummary(req.business!.id, { range, startDate, endDate });
    sendSuccess(res, summary);
  })
);

// ======================== CUSTOMERS ========================
router.get(
  '/customers',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const data = CustomerRepo.list(req.business!.id, {
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      active: typeof req.query.active === 'string' ? req.query.active : undefined,
      sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
      page: Number(req.query.page || 1),
      limit: Number(req.query.limit || 25),
    });
    sendSuccess(res, data);
  })
);

router.post(
  '/customers',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const parsed = customerSchema.parse(req.body);
    const customer = CustomerRepo.create(req.business!.id, parsed);
    sendSuccess(res, { customer }, 'Customer added', 201);
  })
);

router.get(
  '/customers/:id',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const customer = CustomerRepo.findById(req.business!.id, String(req.params.id));
    if (!customer) throw new AppError('Customer not found', 404, 'NOT_FOUND');
    const invoices = InvoiceRepo.list(req.business!.id, { customerId: customer.id, limit: 50 });
    const allPayments = PaymentRepo.list(req.business!.id, { limit: 100 });
    const invoiceIds = new Set(invoices.items.map((i) => i.id));
    const payments = allPayments.items.filter((p) => invoiceIds.has(p.invoiceId));
    sendSuccess(res, { customer, invoices: invoices.items, payments });
  })
);

router.patch(
  '/customers/:id',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const parsed = customerUpdateSchema.parse(req.body);
    const customer = CustomerRepo.update(req.business!.id, String(req.params.id), parsed);
    sendSuccess(res, { customer }, 'Customer updated');
  })
);

router.delete(
  '/customers/:id',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const customer = CustomerRepo.archive(req.business!.id, String(req.params.id));
    sendSuccess(res, { customer }, 'Customer archived');
  })
);

// ======================== PRODUCTS ========================
router.get(
  '/products',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const data = ProductRepo.list(req.business!.id, {
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      type: typeof req.query.type === 'string' ? req.query.type : undefined,
      active: typeof req.query.active === 'string' ? req.query.active : undefined,
      page: Number(req.query.page || 1),
      limit: Number(req.query.limit || 25),
    });
    sendSuccess(res, data);
  })
);

router.post(
  '/products',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const parsed = productSchema.parse(req.body);
    const product = ProductRepo.create(req.business!.id, parsed);
    sendSuccess(res, { product }, 'Product/service created', 201);
  })
);

router.get(
  '/products/:id',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const product = ProductRepo.findById(req.business!.id, String(req.params.id));
    if (!product) throw new AppError('Product not found', 404, 'NOT_FOUND');
    sendSuccess(res, { product });
  })
);

router.patch(
  '/products/:id',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const parsed = productUpdateSchema.parse(req.body);
    const product = ProductRepo.update(req.business!.id, String(req.params.id), parsed);
    sendSuccess(res, { product }, 'Product/service updated');
  })
);

router.delete(
  '/products/:id',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const product = ProductRepo.archive(req.business!.id, String(req.params.id));
    sendSuccess(res, { product }, 'Product/service archived');
  })
);

// ======================== INVOICES ========================
router.get(
  '/invoices',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const data = InvoiceRepo.list(req.business!.id, {
      status: typeof req.query.status === 'string' ? req.query.status : 'all',
      customerId: typeof req.query.customerId === 'string' ? req.query.customerId : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      page: Number(req.query.page || 1),
      limit: Number(req.query.limit || 25),
    });
    sendSuccess(res, data);
  })
);

router.post(
  '/invoices',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const parsed = invoiceCreateSchema.parse(req.body);
    const invoice = InvoiceRepo.create(req.business!.id, req.user!.id, parsed);
    sendSuccess(res, { invoice }, parsed.issueImmediately ? 'Invoice created and issued' : 'Invoice draft saved', 201);
  })
);

router.get(
  '/invoices/:id',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const invoice = InvoiceRepo.findById(req.business!.id, String(req.params.id));
    if (!invoice) throw new AppError('Invoice not found', 404, 'NOT_FOUND');
    const payments = PaymentRepo.list(req.business!.id, { invoiceId: invoice.id, limit: 50 });
    sendSuccess(res, { invoice, payments: payments.items });
  })
);

router.patch(
  '/invoices/:id',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const parsed = invoiceUpdateSchema.parse(req.body);
    const invoice = InvoiceRepo.updateDraft(req.business!.id, req.user!.id, String(req.params.id), parsed);
    sendSuccess(res, { invoice }, 'Invoice draft updated');
  })
);

router.post(
  '/invoices/:id/issue',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const invoice = InvoiceRepo.issue(req.business!.id, req.user!.id, String(req.params.id));
    sendSuccess(res, { invoice }, 'Invoice issued');
  })
);

router.post(
  '/invoices/:id/cancel',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const invoice = InvoiceRepo.cancel(req.business!.id, req.user!.id, String(req.params.id));
    sendSuccess(res, { invoice }, 'Invoice cancelled');
  })
);

router.get(
  '/invoices/:id/pdf',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const invoice = InvoiceRepo.findById(req.business!.id, String(req.params.id));
    if (!invoice) throw new AppError('Invoice not found', 404, 'NOT_FOUND');
    const pdf = await generateInvoicePdfBuffer(invoice);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${invoice.invoiceNumber}.pdf"`);
    res.send(pdf);
  })
);

// ======================== PAYMENTS ========================
router.get(
  '/payments',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const data = PaymentRepo.list(req.business!.id, {
      invoiceId: typeof req.query.invoiceId === 'string' ? req.query.invoiceId : undefined,
      page: Number(req.query.page || 1),
      limit: Number(req.query.limit || 50),
    });
    sendSuccess(res, data);
  })
);

router.get(
  '/invoices/:id/payments',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const invoice = InvoiceRepo.findById(req.business!.id, String(req.params.id));
    if (!invoice) throw new AppError('Invoice not found', 404, 'NOT_FOUND');
    const data = PaymentRepo.list(req.business!.id, { invoiceId: invoice.id, limit: 100 });
    sendSuccess(res, data);
  })
);

router.post(
  '/invoices/:id/payments',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const parsed = paymentCreateSchema.parse(req.body);
    const result = PaymentRepo.recordPayment(req.business!.id, req.user!.id, String(req.params.id), parsed);
    sendSuccess(res, result, 'Payment recorded', 201);
  })
);

// ======================== EXPENSES ========================
router.get(
  '/expenses',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const data = ExpenseRepo.list(req.business!.id, {
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : 'all',
      startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
      endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
      page: Number(req.query.page || 1),
      limit: Number(req.query.limit || 25),
    });
    sendSuccess(res, data);
  })
);

router.post(
  '/expenses',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const parsed = expenseCreateSchema.parse(req.body);
    const expense = ExpenseRepo.create(req.business!.id, req.user!.id, parsed);
    sendSuccess(res, { expense }, 'Expense recorded', 201);
  })
);

router.get(
  '/expenses/:id',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const expense = ExpenseRepo.findById(req.business!.id, String(req.params.id));
    if (!expense) throw new AppError('Expense not found', 404, 'NOT_FOUND');
    sendSuccess(res, { expense });
  })
);

router.patch(
  '/expenses/:id',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const parsed = expenseUpdateSchema.parse(req.body);
    const expense = ExpenseRepo.update(req.business!.id, req.user!.id, String(req.params.id), parsed);
    sendSuccess(res, { expense }, 'Expense updated');
  })
);

router.delete(
  '/expenses/:id',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    ExpenseRepo.delete(req.business!.id, req.user!.id, String(req.params.id));
    sendSuccess(res, { deleted: true }, 'Expense deleted');
  })
);

// ======================== REPORTS ========================
const handleReport = wrap(async (req, res) => {
  const range = typeof req.query.range === 'string' ? req.query.range : 'year';
  const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
  const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;
  const report = getFinancialReports(req.business!.id, { range, startDate, endDate });
  sendSuccess(res, report);
});

router.get('/reports/monthly', requireAuth, requireBusiness, handleReport);
router.get('/reports/revenue', requireAuth, requireBusiness, handleReport);
router.get('/reports/expenses', requireAuth, requireBusiness, handleReport);

// ======================== GEMINI AI ASSISTANT ========================
router.get(
  '/ai/usage',
  requireAuth,
  requireBusiness,
  wrap(async (req, res) => {
    const usage = AIUsageRepo.getMonthlyUsage(req.business!.id);
    sendSuccess(res, { usage });
  })
);

router.post(
  '/ai/invoice-description',
  requireAuth,
  requireBusiness,
  aiRateLimiter,
  wrap(async (req, res) => {
    const parsed = aiDescriptionSchema.parse(req.body);
    const result = await generateLineItemDescription({
      businessId: req.business!.id,
      userId: req.user!.id,
      mode: parsed.mode,
      itemName: parsed.itemName,
      context: parsed.context,
    });
    sendSuccess(res, result, 'Description generated');
  })
);

router.post(
  '/ai/payment-reminder',
  requireAuth,
  requireBusiness,
  aiRateLimiter,
  wrap(async (req, res) => {
    const parsed = aiReminderSchema.parse(req.body);
    const result = await generatePaymentReminder({
      businessId: req.business!.id,
      userId: req.user!.id,
      invoiceId: parsed.invoiceId,
      tone: parsed.tone,
    });
    sendSuccess(res, result, 'Payment reminder drafted');
  })
);

router.post(
  '/ai/business-summary',
  requireAuth,
  requireBusiness,
  aiRateLimiter,
  wrap(async (req, res) => {
    const parsed = aiBusinessSummarySchema.parse(req.body);
    const result = await generateBusinessSummary({
      businessId: req.business!.id,
      userId: req.user!.id,
      prompt: parsed.prompt,
      focus: parsed.focus,
    });
    sendSuccess(res, result, 'Business summary generated');
  })
);

// ======================== PUBLIC SHARED INVOICE ========================
router.get(
  '/public/invoices/:token',
  wrap(async (req, res) => {
    const invoice = InvoiceRepo.findByShareToken(String(req.params.token));
    if (!invoice) throw new AppError('Shared invoice link is invalid or expired.', 404, 'NOT_FOUND');
    sendSuccess(res, { invoice });
  })
);

router.get(
  '/public/invoices/:token/pdf',
  wrap(async (req, res) => {
    const invoice = InvoiceRepo.findByShareToken(String(req.params.token));
    if (!invoice) throw new AppError('Shared invoice link is invalid or expired.', 404, 'NOT_FOUND');
    const pdf = await generateInvoicePdfBuffer(invoice);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${invoice.invoiceNumber}.pdf"`);
    res.send(pdf);
  })
);

export default router;
