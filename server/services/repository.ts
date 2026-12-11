import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { getSqliteDb } from '../config/database.ts';
import { AppError } from '../utils/errors.ts';
import {
  computeInvoiceTotals,
  derivePaymentStatus,
  type ComputedLineItem,
  type DiscountType,
  type InvoiceLifecycleStatus,
  type InvoicePaymentStatus,
  type LineItemInput,
} from '../../shared/invoiceMath.ts';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  isEmailVerified: boolean;
  status: string;
  theme: 'light' | 'dark' | 'astrion';
  createdAt: string;
  updatedAt: string;
}

export interface Address {
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface TaxSettings {
  taxName: string;
  taxRegistrationNumber: string;
  defaultTaxRate: number;
  taxInclusive: boolean;
}

export interface BusinessRecord {
  id: string;
  ownerId: string;
  businessName: string;
  businessType: string;
  logo: string;
  email: string;
  phone: string;
  website: string;
  address: Address;
  country: string;
  currency: string;
  locale: string;
  taxSettings: TaxSettings;
  invoicePrefix: string;
  nextInvoiceNumber: number;
  defaultPaymentTerms: string;
  defaultNotes: string;
  defaultTerms: string;
  onboardingCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerRecord {
  id: string;
  businessId: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  taxNumber: string;
  address: Address;
  notes: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  totalInvoicedMinor?: number;
  totalPaidMinor?: number;
  outstandingMinor?: number;
  invoiceCount?: number;
}

export interface ProductRecord {
  id: string;
  businessId: string;
  name: string;
  sku: string;
  description: string;
  type: 'product' | 'service';
  unit: string;
  priceMinor: number;
  taxRate: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceRecord {
  id: string;
  businessId: string;
  customerId: string;
  invoiceNumber: string;
  status: InvoiceLifecycleStatus;
  paymentStatus: InvoicePaymentStatus;
  customerSnapshot: {
    id: string;
    name: string;
    company: string;
    email: string;
    phone: string;
    taxNumber: string;
    address: Address;
  };
  businessSnapshot: {
    businessName: string;
    logo: string;
    email: string;
    phone: string;
    website: string;
    address: Address;
    taxSettings: TaxSettings;
    locale: string;
  };
  items: ComputedLineItem[];
  currency: string;
  invoiceDiscountType: DiscountType;
  invoiceDiscountValue: number;
  subtotalMinor: number;
  discountMinor: number;
  taxTotalMinor: number;
  totalMinor: number;
  paidMinor: number;
  balanceMinor: number;
  issueDate: string;
  dueDate: string;
  paymentTerms: string;
  notes: string;
  paymentInstructions: string;
  terms: string;
  shareToken: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  businessId: string;
  invoiceId: string;
  invoiceNumber?: string;
  customerName?: string;
  amountMinor: number;
  currency: string;
  method: 'cash' | 'upi' | 'bank_transfer' | 'card' | 'online' | 'other';
  reference: string;
  idempotencyKey: string;
  notes: string;
  paidAt: string;
  recordedBy: string;
  createdAt: string;
}

export interface ExpenseRecord {
  id: string;
  businessId: string;
  title: string;
  category: string;
  amountMinor: number;
  currency: string;
  expenseDate: string;
  vendor: string;
  notes: string;
  receiptUrl: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionRecord {
  id: string;
  businessId: string;
  plan: 'free';
  status: string;
  provider: string;
  isUnlimited: boolean;
  monthlyInvoiceLimit: number | null;
  customerLimit: number | null;
  aiMonthlyLimit: number | null;
  currentPeriodEnd: string;
}

function nowIso(): string {
  return new Date().toISOString();
}

function genId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function safeJsonParse<T>(str: string | null | undefined, fallback: T): T {
  if (!str) return fallback;
  try {
    return JSON.parse(str) as T;
  } catch {
    return fallback;
  }
}

function mapUser(row: any): UserRecord {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    isEmailVerified: Boolean(row.isEmailVerified),
    status: row.status,
    theme: row.theme === 'astrion' ? 'astrion' : row.theme === 'dark' ? 'dark' : 'light',
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapBusiness(row: any): BusinessRecord {
  const defaultAddr: Address = { street: '', city: '', state: '', postalCode: '', country: row.country || 'India' };
  const defaultTax: TaxSettings = { taxName: 'GST', taxRegistrationNumber: '', defaultTaxRate: 18, taxInclusive: false };
  return {
    id: row.id,
    ownerId: row.ownerId,
    businessName: row.businessName,
    businessType: row.businessType,
    logo: row.logo,
    email: row.email,
    phone: row.phone,
    website: row.website,
    address: { ...defaultAddr, ...safeJsonParse(row.addressJson, {}) },
    country: row.country,
    currency: row.currency,
    locale: row.locale,
    taxSettings: { ...defaultTax, ...safeJsonParse(row.taxSettingsJson, {}) },
    invoicePrefix: row.invoicePrefix,
    nextInvoiceNumber: Number(row.nextInvoiceNumber),
    defaultPaymentTerms: row.defaultPaymentTerms,
    defaultNotes: row.defaultNotes,
    defaultTerms: row.defaultTerms,
    onboardingCompleted: Boolean(row.onboardingCompleted),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapCustomer(row: any): CustomerRecord {
  return {
    id: row.id,
    businessId: row.businessId,
    name: row.name,
    company: row.company || '',
    email: row.email,
    phone: row.phone || '',
    taxNumber: row.taxNumber || '',
    address: {
      street: '',
      city: '',
      state: '',
      postalCode: '',
      country: '',
      ...safeJsonParse(row.addressJson, {}),
    },
    notes: row.notes || '',
    isActive: Boolean(row.isActive),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapProduct(row: any): ProductRecord {
  return {
    id: row.id,
    businessId: row.businessId,
    name: row.name,
    sku: row.sku || '',
    description: row.description || '',
    type: row.type === 'product' ? 'product' : 'service',
    unit: row.unit || 'unit',
    priceMinor: Number(row.priceMinor),
    taxRate: Number(row.taxRate),
    isActive: Boolean(row.isActive),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapInvoice(row: any): InvoiceRecord {
  const status = row.status as InvoiceLifecycleStatus;
  const totalMinor = Number(row.totalMinor);
  const paidMinor = Number(row.paidMinor);
  const paymentStatus = derivePaymentStatus({
    status,
    totalMinor,
    paidMinor,
    dueDate: row.dueDate,
  });

  return {
    id: row.id,
    businessId: row.businessId,
    customerId: row.customerId,
    invoiceNumber: row.invoiceNumber,
    status,
    paymentStatus,
    customerSnapshot: safeJsonParse(row.customerSnapshotJson, {} as any),
    businessSnapshot: safeJsonParse(row.businessSnapshotJson, {} as any),
    items: safeJsonParse(row.itemsJson, []),
    currency: row.currency,
    invoiceDiscountType: row.invoiceDiscountType === 'fixed' ? 'fixed' : 'percentage',
    invoiceDiscountValue: Number(row.invoiceDiscountValue || 0),
    subtotalMinor: Number(row.subtotalMinor),
    discountMinor: Number(row.discountMinor),
    taxTotalMinor: Number(row.taxTotalMinor),
    totalMinor,
    paidMinor,
    balanceMinor: Number(row.balanceMinor),
    issueDate: row.issueDate,
    dueDate: row.dueDate,
    paymentTerms: row.paymentTerms,
    notes: row.notes || '',
    paymentInstructions: row.paymentInstructions || '',
    terms: row.terms || '',
    shareToken: row.shareToken,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapPayment(row: any): PaymentRecord {
  return {
    id: row.id,
    businessId: row.businessId,
    invoiceId: row.invoiceId,
    invoiceNumber: row.invoiceNumber,
    customerName: row.customerName,
    amountMinor: Number(row.amountMinor),
    currency: row.currency,
    method: row.method,
    reference: row.reference || '',
    idempotencyKey: row.idempotencyKey || '',
    notes: row.notes || '',
    paidAt: row.paidAt,
    recordedBy: row.recordedBy,
    createdAt: row.createdAt,
  };
}

function mapExpense(row: any): ExpenseRecord {
  return {
    id: row.id,
    businessId: row.businessId,
    title: row.title,
    category: row.category,
    amountMinor: Number(row.amountMinor),
    currency: row.currency,
    expenseDate: row.expenseDate,
    vendor: row.vendor || '',
    notes: row.notes || '',
    receiptUrl: row.receiptUrl || '',
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function withSqliteTransaction<T>(fn: () => T): T {
  const db = getSqliteDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback errors
    }
    throw err;
  }
}

export function logAudit(params: {
  businessId: string;
  userId: string;
  action: string;
  entityType: string;
  entityId: string;
  details?: Record<string, unknown>;
}) {
  const db = getSqliteDb();
  db.prepare(
    `INSERT INTO audit_logs (id, businessId, userId, action, entityType, entityId, detailsJson, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    genId('aud'),
    params.businessId,
    params.userId,
    params.action,
    params.entityType,
    params.entityId,
    JSON.stringify(params.details || {}),
    nowIso()
  );
}

export const AuthRepo = {
  findUserByEmail(email: string): (UserRecord & { passwordHash: string }) | null {
    const db = getSqliteDb();
    const row = db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(email) as any;
    if (!row) return null;
    return { ...mapUser(row), passwordHash: row.passwordHash };
  },

  findUserById(id: string): UserRecord | null {
    const db = getSqliteDb();
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
    return row ? mapUser(row) : null;
  },

  async createUser(input: { name: string; email: string; password: string }): Promise<UserRecord> {
    const db = getSqliteDb();
    const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(input.email);
    if (existing) {
      throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
    }
    const id = genId('usr');
    const now = nowIso();
    const passwordHash = await bcrypt.hash(input.password, 10);
    const verificationToken = crypto.randomBytes(20).toString('hex');

    db.prepare(
      `INSERT INTO users (id, name, email, passwordHash, isEmailVerified, verificationToken, status, theme, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, 1, ?, 'active', 'light', ?, ?)`
    ).run(id, input.name, input.email.toLowerCase(), passwordHash, verificationToken, now, now);

    return this.findUserById(id)!;
  },

  updateUserProfile(userId: string, patch: { name?: string; theme?: 'light' | 'dark' | 'astrion' }): UserRecord {
    const db = getSqliteDb();
    const current = this.findUserById(userId);
    if (!current) throw new AppError('User not found', 404, 'NOT_FOUND');

    const nextName = patch.name ?? current.name;
    const nextTheme = patch.theme ?? current.theme;
    db.prepare('UPDATE users SET name = ?, theme = ?, updatedAt = ? WHERE id = ?').run(
      nextName,
      nextTheme,
      nowIso(),
      userId
    );
    return this.findUserById(userId)!;
  },

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    const db = getSqliteDb();
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
    if (!row) throw new AppError('User not found', 404, 'NOT_FOUND');
    const ok = await bcrypt.compare(currentPassword, row.passwordHash);
    if (!ok) throw new AppError('Current password is incorrect.', 400, 'INVALID_PASSWORD');
    const hash = await bcrypt.hash(newPassword, 10);
    db.prepare('UPDATE users SET passwordHash = ?, updatedAt = ? WHERE id = ?').run(hash, nowIso(), userId);
  },

  setResetToken(email: string): { resetToken: string } | null {
    const db = getSqliteDb();
    const row = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(email) as any;
    if (!row) return null;
    const token = crypto.randomBytes(16).toString('hex');
    const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    db.prepare('UPDATE users SET resetToken = ?, resetTokenExpiresAt = ?, updatedAt = ? WHERE id = ?').run(
      token,
      expires,
      nowIso(),
      row.id
    );
    return { resetToken: token };
  },

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const db = getSqliteDb();
    const row = db.prepare('SELECT * FROM users WHERE resetToken = ?').get(token) as any;
    if (!row || !row.resetTokenExpiresAt || row.resetTokenExpiresAt < nowIso()) {
      throw new AppError('Reset token is invalid or has expired.', 400, 'INVALID_RESET_TOKEN');
    }
    const hash = await bcrypt.hash(newPassword, 10);
    db.prepare(
      `UPDATE users SET passwordHash = ?, resetToken = '', resetTokenExpiresAt = '', updatedAt = ? WHERE id = ?`
    ).run(hash, nowIso(), row.id);
  },
};

export const BusinessRepo = {
  findByOwnerId(ownerId: string): BusinessRecord | null {
    const db = getSqliteDb();
    const row = db.prepare('SELECT * FROM businesses WHERE ownerId = ?').get(ownerId) as any;
    return row ? mapBusiness(row) : null;
  },

  findById(businessId: string): BusinessRecord | null {
    const db = getSqliteDb();
    const row = db.prepare('SELECT * FROM businesses WHERE id = ?').get(businessId) as any;
    return row ? mapBusiness(row) : null;
  },

  createForOwner(ownerId: string, data: any): BusinessRecord {
    const db = getSqliteDb();
    const existing = this.findByOwnerId(ownerId);
    if (existing) {
      return this.update(existing.id, { ...data, onboardingCompleted: true });
    }
    const id = genId('biz');
    const now = nowIso();
    const address: Address = {
      street: data.address?.street || '',
      city: data.address?.city || '',
      state: data.address?.state || '',
      postalCode: data.address?.postalCode || '',
      country: data.address?.country || data.country || 'India',
    };
    const taxSettings: TaxSettings = {
      taxName: data.taxSettings?.taxName ?? 'GST',
      taxRegistrationNumber: data.taxSettings?.taxRegistrationNumber ?? '',
      defaultTaxRate: Number(data.taxSettings?.defaultTaxRate ?? 18),
      taxInclusive: Boolean(data.taxSettings?.taxInclusive ?? false),
    };

    withSqliteTransaction(() => {
      db.prepare(
        `INSERT INTO businesses (
          id, ownerId, businessName, businessType, logo, email, phone, website,
          addressJson, country, currency, locale, taxSettingsJson,
          invoicePrefix, nextInvoiceNumber, defaultPaymentTerms, defaultNotes, defaultTerms,
          onboardingCompleted, createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        ownerId,
        data.businessName,
        data.businessType || 'Services',
        data.logo || '',
        data.email,
        data.phone || '',
        data.website || '',
        JSON.stringify(address),
        data.country || 'India',
        data.currency || 'INR',
        data.locale || 'en-IN',
        JSON.stringify(taxSettings),
        data.invoicePrefix || 'INV-',
        Number(data.nextInvoiceNumber || 1001),
        data.defaultPaymentTerms || 'Net 15',
        data.defaultNotes || 'Thank you for your business.',
        data.defaultTerms || 'Payment is due within the agreed payment terms.',
        data.onboardingCompleted !== undefined ? (data.onboardingCompleted ? 1 : 0) : 1,
        now,
        now
      );

      db.prepare(
        `INSERT INTO subscriptions (id, businessId, plan, status, provider, monthlyInvoiceLimit, customerLimit, aiMonthlyLimit, currentPeriodEnd, createdAt, updatedAt)
         VALUES (?, ?, 'free', 'active', 'none', -1, -1, -1, ?, ?, ?)`
      ).run(genId('sub'), id, new Date(Date.now() + 3650 * 86400000).toISOString(), now, now);
    });

    return this.findById(id)!;
  },

  update(businessId: string, patch: any): BusinessRecord {
    const db = getSqliteDb();
    const current = this.findById(businessId);
    if (!current) throw new AppError('Business not found', 404, 'NOT_FOUND');

    const address = patch.address ? { ...current.address, ...patch.address } : current.address;
    const taxSettings = patch.taxSettings
      ? { ...current.taxSettings, ...patch.taxSettings }
      : current.taxSettings;

    db.prepare(
      `UPDATE businesses SET
        businessName = ?, businessType = ?, logo = ?, email = ?, phone = ?, website = ?,
        addressJson = ?, country = ?, currency = ?, locale = ?, taxSettingsJson = ?,
        invoicePrefix = ?, nextInvoiceNumber = ?, defaultPaymentTerms = ?, defaultNotes = ?, defaultTerms = ?,
        onboardingCompleted = ?, updatedAt = ?
       WHERE id = ?`
    ).run(
      patch.businessName ?? current.businessName,
      patch.businessType ?? current.businessType,
      patch.logo ?? current.logo,
      patch.email ?? current.email,
      patch.phone ?? current.phone,
      patch.website ?? current.website,
      JSON.stringify(address),
      patch.country ?? current.country,
      patch.currency ?? current.currency,
      patch.locale ?? current.locale,
      JSON.stringify(taxSettings),
      patch.invoicePrefix ?? current.invoicePrefix,
      patch.nextInvoiceNumber ?? current.nextInvoiceNumber,
      patch.defaultPaymentTerms ?? current.defaultPaymentTerms,
      patch.defaultNotes ?? current.defaultNotes,
      patch.defaultTerms ?? current.defaultTerms,
      patch.onboardingCompleted !== undefined
        ? patch.onboardingCompleted
          ? 1
          : 0
        : current.onboardingCompleted
          ? 1
          : 0,
      nowIso(),
      businessId
    );
    return this.findById(businessId)!;
  },

  getSubscription(businessId: string): SubscriptionRecord | null {
    const db = getSqliteDb();
    const row = db.prepare('SELECT * FROM subscriptions WHERE businessId = ?').get(businessId) as any;
    if (!row) return null;
    const invLimit = Number(row.monthlyInvoiceLimit);
    const custLimit = Number(row.customerLimit);
    const aiLimit = Number(row.aiMonthlyLimit);
    return {
      id: row.id,
      businessId: row.businessId,
      plan: 'free',
      status: row.status || 'active',
      provider: 'none',
      isUnlimited: true,
      monthlyInvoiceLimit: invLimit < 0 ? null : invLimit,
      customerLimit: custLimit < 0 ? null : custLimit,
      aiMonthlyLimit: aiLimit < 0 ? null : aiLimit,
      currentPeriodEnd: row.currentPeriodEnd,
    };
  },
};

export const CustomerRepo = {
  list(
    businessId: string,
    opts: { search?: string; active?: string; page?: number; limit?: number; sort?: string }
  ) {
    const db = getSqliteDb();
    const page = Math.max(1, opts.page || 1);
    const limit = Math.min(100, Math.max(1, opts.limit || 20));
    const offset = (page - 1) * limit;

    let where = 'WHERE c.businessId = ?';
    const params: any[] = [businessId];

    if (opts.active === 'true') {
      where += ' AND c.isActive = 1';
    } else if (opts.active === 'false') {
      where += ' AND c.isActive = 0';
    } else if (opts.active !== 'all') {
      where += ' AND c.isActive = 1';
    }

    if (opts.search) {
      where += ' AND (LOWER(c.name) LIKE ? OR LOWER(c.company) LIKE ? OR LOWER(c.email) LIKE ? OR c.phone LIKE ?)';
      const q = `%${opts.search.toLowerCase()}%`;
      params.push(q, q, q, q);
    }

    const totalRow = db.prepare(`SELECT COUNT(*) as cnt FROM customers c ${where}`).get(...params) as any;
    const total = Number(totalRow?.cnt || 0);

    const orderBy =
      opts.sort === 'name'
        ? 'c.name ASC'
        : opts.sort === 'oldest'
          ? 'c.createdAt ASC'
          : 'c.createdAt DESC';

    const rows = db
      .prepare(
        `SELECT c.*,
           COALESCE((SELECT SUM(totalMinor) FROM invoices i WHERE i.customerId = c.id AND i.businessId = c.businessId AND i.status != 'cancelled' AND i.status != 'draft'), 0) as totalInvoicedMinor,
           COALESCE((SELECT SUM(paidMinor) FROM invoices i WHERE i.customerId = c.id AND i.businessId = c.businessId AND i.status != 'cancelled'), 0) as totalPaidMinor,
           COALESCE((SELECT SUM(balanceMinor) FROM invoices i WHERE i.customerId = c.id AND i.businessId = c.businessId AND i.status = 'issued'), 0) as outstandingMinor,
           COALESCE((SELECT COUNT(*) FROM invoices i WHERE i.customerId = c.id AND i.businessId = c.businessId), 0) as invoiceCount
         FROM customers c
         ${where}
         ORDER BY ${orderBy}
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset) as any[];

    return {
      items: rows.map((r) => ({
        ...mapCustomer(r),
        totalInvoicedMinor: Number(r.totalInvoicedMinor || 0),
        totalPaidMinor: Number(r.totalPaidMinor || 0),
        outstandingMinor: Number(r.outstandingMinor || 0),
        invoiceCount: Number(r.invoiceCount || 0),
      })),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },

  findById(businessId: string, customerId: string): CustomerRecord | null {
    const db = getSqliteDb();
    const row = db
      .prepare('SELECT * FROM customers WHERE id = ? AND businessId = ?')
      .get(customerId, businessId) as any;
    if (!row) return null;

    const stats = db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN status = 'issued' THEN totalMinor ELSE 0 END), 0) as totalInvoicedMinor,
           COALESCE(SUM(CASE WHEN status != 'cancelled' THEN paidMinor ELSE 0 END), 0) as totalPaidMinor,
           COALESCE(SUM(CASE WHEN status = 'issued' THEN balanceMinor ELSE 0 END), 0) as outstandingMinor,
           COUNT(*) as invoiceCount
         FROM invoices WHERE customerId = ? AND businessId = ?`
      )
      .get(customerId, businessId) as any;

    return {
      ...mapCustomer(row),
      totalInvoicedMinor: Number(stats?.totalInvoicedMinor || 0),
      totalPaidMinor: Number(stats?.totalPaidMinor || 0),
      outstandingMinor: Number(stats?.outstandingMinor || 0),
      invoiceCount: Number(stats?.invoiceCount || 0),
    };
  },

  create(businessId: string, data: any): CustomerRecord {
    const db = getSqliteDb();
    const id = genId('cus');
    const now = nowIso();
    const address = {
      street: data.address?.street || '',
      city: data.address?.city || '',
      state: data.address?.state || '',
      postalCode: data.address?.postalCode || '',
      country: data.address?.country || '',
    };

    db.prepare(
      `INSERT INTO customers (id, businessId, name, company, email, phone, taxNumber, addressJson, notes, isActive, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      businessId,
      data.name,
      data.company || '',
      data.email.toLowerCase(),
      data.phone || '',
      data.taxNumber || '',
      JSON.stringify(address),
      data.notes || '',
      data.isActive === false ? 0 : 1,
      now,
      now
    );

    return this.findById(businessId, id)!;
  },

  update(businessId: string, customerId: string, patch: any): CustomerRecord {
    const db = getSqliteDb();
    const current = this.findById(businessId, customerId);
    if (!current) throw new AppError('Customer not found', 404, 'NOT_FOUND');

    const address = patch.address ? { ...current.address, ...patch.address } : current.address;
    db.prepare(
      `UPDATE customers SET name = ?, company = ?, email = ?, phone = ?, taxNumber = ?, addressJson = ?, notes = ?, isActive = ?, updatedAt = ?
       WHERE id = ? AND businessId = ?`
    ).run(
      patch.name ?? current.name,
      patch.company ?? current.company,
      (patch.email ?? current.email).toLowerCase(),
      patch.phone ?? current.phone,
      patch.taxNumber ?? current.taxNumber,
      JSON.stringify(address),
      patch.notes ?? current.notes,
      patch.isActive !== undefined ? (patch.isActive ? 1 : 0) : current.isActive ? 1 : 0,
      nowIso(),
      customerId,
      businessId
    );
    return this.findById(businessId, customerId)!;
  },

  archive(businessId: string, customerId: string): CustomerRecord {
    return this.update(businessId, customerId, { isActive: false });
  },
};

export const ProductRepo = {
  list(
    businessId: string,
    opts: { search?: string; type?: string; active?: string; page?: number; limit?: number }
  ) {
    const db = getSqliteDb();
    const page = Math.max(1, opts.page || 1);
    const limit = Math.min(100, Math.max(1, opts.limit || 20));
    const offset = (page - 1) * limit;

    let where = 'WHERE businessId = ?';
    const params: any[] = [businessId];

    if (opts.active === 'false') {
      where += ' AND isActive = 0';
    } else if (opts.active !== 'all') {
      where += ' AND isActive = 1';
    }

    if (opts.type === 'product' || opts.type === 'service') {
      where += ' AND type = ?';
      params.push(opts.type);
    }

    if (opts.search) {
      where += ' AND (LOWER(name) LIKE ? OR LOWER(sku) LIKE ? OR LOWER(description) LIKE ?)';
      const q = `%${opts.search.toLowerCase()}%`;
      params.push(q, q, q);
    }

    const totalRow = db.prepare(`SELECT COUNT(*) as cnt FROM products ${where}`).get(...params) as any;
    const total = Number(totalRow?.cnt || 0);

    const rows = db
      .prepare(`SELECT * FROM products ${where} ORDER BY createdAt DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset) as any[];

    return {
      items: rows.map(mapProduct),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },

  findById(businessId: string, productId: string): ProductRecord | null {
    const db = getSqliteDb();
    const row = db
      .prepare('SELECT * FROM products WHERE id = ? AND businessId = ?')
      .get(productId, businessId) as any;
    return row ? mapProduct(row) : null;
  },

  create(businessId: string, data: any): ProductRecord {
    const db = getSqliteDb();
    const id = genId('prd');
    const now = nowIso();

    db.prepare(
      `INSERT INTO products (id, businessId, name, sku, description, type, unit, priceMinor, taxRate, isActive, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      businessId,
      data.name,
      data.sku || '',
      data.description || '',
      data.type === 'product' ? 'product' : 'service',
      data.unit || 'unit',
      Math.round(Number(data.priceMinor)),
      Number(data.taxRate || 0),
      data.isActive === false ? 0 : 1,
      now,
      now
    );

    return this.findById(businessId, id)!;
  },

  update(businessId: string, productId: string, patch: any): ProductRecord {
    const db = getSqliteDb();
    const current = this.findById(businessId, productId);
    if (!current) throw new AppError('Product not found', 404, 'NOT_FOUND');

    db.prepare(
      `UPDATE products SET name = ?, sku = ?, description = ?, type = ?, unit = ?, priceMinor = ?, taxRate = ?, isActive = ?, updatedAt = ?
       WHERE id = ? AND businessId = ?`
    ).run(
      patch.name ?? current.name,
      patch.sku ?? current.sku,
      patch.description ?? current.description,
      patch.type ?? current.type,
      patch.unit ?? current.unit,
      patch.priceMinor !== undefined ? Math.round(Number(patch.priceMinor)) : current.priceMinor,
      patch.taxRate !== undefined ? Number(patch.taxRate) : current.taxRate,
      patch.isActive !== undefined ? (patch.isActive ? 1 : 0) : current.isActive ? 1 : 0,
      nowIso(),
      productId,
      businessId
    );
    return this.findById(businessId, productId)!;
  },

  archive(businessId: string, productId: string): ProductRecord {
    return this.update(businessId, productId, { isActive: false });
  },
};

export const InvoiceRepo = {
  list(
    businessId: string,
    opts: { status?: string; customerId?: string; search?: string; page?: number; limit?: number }
  ) {
    const db = getSqliteDb();
    const page = Math.max(1, opts.page || 1);
    const limit = Math.min(100, Math.max(1, opts.limit || 25));

    let where = 'WHERE businessId = ?';
    const params: any[] = [businessId];

    if (opts.customerId) {
      where += ' AND customerId = ?';
      params.push(opts.customerId);
    }

    if (opts.search) {
      where += ' AND (LOWER(invoiceNumber) LIKE ? OR LOWER(customerSnapshotJson) LIKE ?)';
      const q = `%${opts.search.toLowerCase()}%`;
      params.push(q, q);
    }

    // Fetch matching rows so derived overdue filter is always 100% consistent with current date
    const rows = db.prepare(`SELECT * FROM invoices ${where} ORDER BY issueDate DESC, createdAt DESC`).all(...params) as any[];
    let mapped = rows.map(mapInvoice);

    if (opts.status && opts.status !== 'all') {
      const f = opts.status.toLowerCase();
      mapped = mapped.filter((inv) => {
        if (f === 'draft') return inv.status === 'draft';
        if (f === 'cancelled') return inv.status === 'cancelled';
        if (f === 'issued') return inv.status === 'issued';
        if (f === 'paid') return inv.status === 'issued' && inv.paymentStatus === 'paid';
        if (f === 'partial') return inv.status === 'issued' && inv.paymentStatus === 'partial';
        if (f === 'overdue') return inv.status === 'issued' && inv.paymentStatus === 'overdue';
        if (f === 'unpaid') return inv.status === 'issued' && inv.paymentStatus === 'unpaid';
        return true;
      });
    }

    const total = mapped.length;
    const offset = (page - 1) * limit;
    const items = mapped.slice(offset, offset + limit);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },

  findById(businessId: string, invoiceId: string): InvoiceRecord | null {
    const db = getSqliteDb();
    const row = db
      .prepare('SELECT * FROM invoices WHERE id = ? AND businessId = ?')
      .get(invoiceId, businessId) as any;
    return row ? mapInvoice(row) : null;
  },

  findByShareToken(shareToken: string): InvoiceRecord | null {
    const db = getSqliteDb();
    const row = db.prepare('SELECT * FROM invoices WHERE shareToken = ?').get(shareToken) as any;
    return row ? mapInvoice(row) : null;
  },

  create(businessId: string, userId: string, data: any): InvoiceRecord {
    const db = getSqliteDb();

    return withSqliteTransaction(() => {
      const business = BusinessRepo.findById(businessId);
      if (!business) throw new AppError('Business workspace not found.', 404, 'BUSINESS_NOT_FOUND');

      const customer = CustomerRepo.findById(businessId, data.customerId);
      if (!customer) throw new AppError('Selected customer does not belong to this business.', 404, 'CUSTOMER_NOT_FOUND');

      // Atomic invoice number allocation inside BEGIN IMMEDIATE transaction
      const bizRow = db
        .prepare('SELECT invoicePrefix, nextInvoiceNumber FROM businesses WHERE id = ?')
        .get(businessId) as any;
      const allocatedSeq = Number(bizRow.nextInvoiceNumber);
      const invoiceNumber = `${bizRow.invoicePrefix}${allocatedSeq}`;
      db.prepare('UPDATE businesses SET nextInvoiceNumber = ?, updatedAt = ? WHERE id = ?').run(
        allocatedSeq + 1,
        nowIso(),
        businessId
      );

      const totals = computeInvoiceTotals({
        items: data.items as LineItemInput[],
        invoiceDiscountType: data.invoiceDiscountType,
        invoiceDiscountValue: data.invoiceDiscountValue,
        paidMinor: 0,
      });

      const status: InvoiceLifecycleStatus = data.issueImmediately ? 'issued' : 'draft';
      const paymentStatus = derivePaymentStatus({
        status,
        totalMinor: totals.totalMinor,
        paidMinor: 0,
        dueDate: data.dueDate,
      });

      const customerSnapshot = {
        id: customer.id,
        name: customer.name,
        company: customer.company,
        email: customer.email,
        phone: customer.phone,
        taxNumber: customer.taxNumber,
        address: customer.address,
      };

      const businessSnapshot = {
        businessName: business.businessName,
        logo: business.logo,
        email: business.email,
        phone: business.phone,
        website: business.website,
        address: business.address,
        taxSettings: business.taxSettings,
        locale: business.locale,
      };

      const id = genId('inv');
      const now = nowIso();
      const shareToken = crypto.randomBytes(18).toString('hex');

      db.prepare(
        `INSERT INTO invoices (
          id, businessId, customerId, invoiceNumber, status, paymentStatus,
          customerSnapshotJson, businessSnapshotJson, itemsJson, currency,
          invoiceDiscountType, invoiceDiscountValue, subtotalMinor, discountMinor, taxTotalMinor,
          totalMinor, paidMinor, balanceMinor, issueDate, dueDate, paymentTerms,
          notes, paymentInstructions, terms, shareToken, createdBy, createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        businessId,
        customer.id,
        invoiceNumber,
        status,
        paymentStatus,
        JSON.stringify(customerSnapshot),
        JSON.stringify(businessSnapshot),
        JSON.stringify(totals.items),
        business.currency,
        data.invoiceDiscountType || 'percentage',
        Number(data.invoiceDiscountValue || 0),
        totals.subtotalMinor,
        totals.discountMinor,
        totals.taxTotalMinor,
        totals.totalMinor,
        0,
        totals.balanceMinor,
        data.issueDate,
        data.dueDate,
        data.paymentTerms || business.defaultPaymentTerms,
        data.notes ?? business.defaultNotes,
        data.paymentInstructions || '',
        data.terms ?? business.defaultTerms,
        shareToken,
        userId,
        now,
        now
      );

      logAudit({
        businessId,
        userId,
        action: status === 'issued' ? 'INVOICE_CREATED_AND_ISSUED' : 'INVOICE_DRAFT_CREATED',
        entityType: 'invoice',
        entityId: id,
        details: { invoiceNumber, totalMinor: totals.totalMinor },
      });

      return this.findById(businessId, id)!;
    });
  },

  updateDraft(businessId: string, userId: string, invoiceId: string, patch: any): InvoiceRecord {
    const db = getSqliteDb();

    return withSqliteTransaction(() => {
      const current = this.findById(businessId, invoiceId);
      if (!current) throw new AppError('Invoice not found', 404, 'NOT_FOUND');
      if (current.status !== 'draft') {
        throw new AppError(
          'Issued or cancelled invoices cannot be edited directly. Create a new invoice or cancel this one.',
          409,
          'INVOICE_IMMUTABLE'
        );
      }

      let customerSnapshot = current.customerSnapshot;
      let customerId = current.customerId;
      if (patch.customerId && patch.customerId !== current.customerId) {
        const customer = CustomerRepo.findById(businessId, patch.customerId);
        if (!customer) throw new AppError('Customer not found', 404, 'CUSTOMER_NOT_FOUND');
        customerId = customer.id;
        customerSnapshot = {
          id: customer.id,
          name: customer.name,
          company: customer.company,
          email: customer.email,
          phone: customer.phone,
          taxNumber: customer.taxNumber,
          address: customer.address,
        };
      }

      const itemsInput = patch.items ?? current.items;
      const discountType = patch.invoiceDiscountType ?? current.invoiceDiscountType;
      const discountValue = patch.invoiceDiscountValue ?? current.invoiceDiscountValue;
      const totals = computeInvoiceTotals({
        items: itemsInput,
        invoiceDiscountType: discountType,
        invoiceDiscountValue: discountValue,
        paidMinor: current.paidMinor,
      });

      const dueDate = patch.dueDate ?? current.dueDate;
      const paymentStatus = derivePaymentStatus({
        status: current.status,
        totalMinor: totals.totalMinor,
        paidMinor: current.paidMinor,
        dueDate,
      });

      db.prepare(
        `UPDATE invoices SET
          customerId = ?, customerSnapshotJson = ?, itemsJson = ?,
          invoiceDiscountType = ?, invoiceDiscountValue = ?,
          subtotalMinor = ?, discountMinor = ?, taxTotalMinor = ?, totalMinor = ?, balanceMinor = ?,
          paymentStatus = ?, issueDate = ?, dueDate = ?, paymentTerms = ?,
          notes = ?, paymentInstructions = ?, terms = ?, updatedAt = ?
         WHERE id = ? AND businessId = ?`
      ).run(
        customerId,
        JSON.stringify(customerSnapshot),
        JSON.stringify(totals.items),
        discountType,
        Number(discountValue || 0),
        totals.subtotalMinor,
        totals.discountMinor,
        totals.taxTotalMinor,
        totals.totalMinor,
        totals.balanceMinor,
        paymentStatus,
        patch.issueDate ?? current.issueDate,
        dueDate,
        patch.paymentTerms ?? current.paymentTerms,
        patch.notes ?? current.notes,
        patch.paymentInstructions ?? current.paymentInstructions,
        patch.terms ?? current.terms,
        nowIso(),
        invoiceId,
        businessId
      );

      logAudit({
        businessId,
        userId,
        action: 'INVOICE_DRAFT_UPDATED',
        entityType: 'invoice',
        entityId: invoiceId,
        details: { invoiceNumber: current.invoiceNumber, totalMinor: totals.totalMinor },
      });

      return this.findById(businessId, invoiceId)!;
    });
  },

  issue(businessId: string, userId: string, invoiceId: string): InvoiceRecord {
    const db = getSqliteDb();
    return withSqliteTransaction(() => {
      const current = this.findById(businessId, invoiceId);
      if (!current) throw new AppError('Invoice not found', 404, 'NOT_FOUND');
      if (current.status === 'cancelled') {
        throw new AppError('Cancelled invoices cannot be issued.', 409, 'INVOICE_CANCELLED');
      }
      if (current.status === 'issued') {
        return current;
      }
      const paymentStatus = derivePaymentStatus({
        status: 'issued',
        totalMinor: current.totalMinor,
        paidMinor: current.paidMinor,
        dueDate: current.dueDate,
      });
      db.prepare('UPDATE invoices SET status = ?, paymentStatus = ?, updatedAt = ? WHERE id = ? AND businessId = ?').run(
        'issued',
        paymentStatus,
        nowIso(),
        invoiceId,
        businessId
      );
      logAudit({
        businessId,
        userId,
        action: 'INVOICE_ISSUED',
        entityType: 'invoice',
        entityId: invoiceId,
        details: { invoiceNumber: current.invoiceNumber },
      });
      return this.findById(businessId, invoiceId)!;
    });
  },

  cancel(businessId: string, userId: string, invoiceId: string): InvoiceRecord {
    const db = getSqliteDb();
    return withSqliteTransaction(() => {
      const current = this.findById(businessId, invoiceId);
      if (!current) throw new AppError('Invoice not found', 404, 'NOT_FOUND');
      if (current.paidMinor > 0) {
        throw new AppError('Cannot cancel an invoice that already has recorded payments.', 409, 'INVOICE_HAS_PAYMENTS');
      }
      db.prepare('UPDATE invoices SET status = ?, paymentStatus = ?, balanceMinor = 0, updatedAt = ? WHERE id = ? AND businessId = ?').run(
        'cancelled',
        'unpaid',
        nowIso(),
        invoiceId,
        businessId
      );
      logAudit({
        businessId,
        userId,
        action: 'INVOICE_CANCELLED',
        entityType: 'invoice',
        entityId: invoiceId,
        details: { invoiceNumber: current.invoiceNumber },
      });
      return this.findById(businessId, invoiceId)!;
    });
  },
};

export const PaymentRepo = {
  list(businessId: string, opts: { invoiceId?: string; page?: number; limit?: number } = {}) {
    const db = getSqliteDb();
    const page = Math.max(1, opts.page || 1);
    const limit = Math.min(100, Math.max(1, opts.limit || 50));
    const offset = (page - 1) * limit;

    let where = 'WHERE p.businessId = ?';
    const params: any[] = [businessId];
    if (opts.invoiceId) {
      where += ' AND p.invoiceId = ?';
      params.push(opts.invoiceId);
    }

    const agg = db
      .prepare(`SELECT COUNT(*) as cnt, COALESCE(SUM(p.amountMinor), 0) as totalMinor FROM payments p ${where}`)
      .get(...params) as any;
    const total = Number(agg?.cnt || 0);
    const totalAmountMinor = Number(agg?.totalMinor || 0);

    const rows = db
      .prepare(
        `SELECT p.*, i.invoiceNumber, i.customerSnapshotJson
         FROM payments p
         JOIN invoices i ON i.id = p.invoiceId
         ${where}
         ORDER BY p.paidAt DESC, p.createdAt DESC
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset) as any[];

    return {
      items: rows.map((r) => {
        const snap = safeJsonParse<any>(r.customerSnapshotJson, {});
        return mapPayment({ ...r, customerName: snap.name || '' });
      }),
      total,
      totalAmountMinor,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },

  recordPayment(businessId: string, userId: string, invoiceId: string, data: any): { payment: PaymentRecord; invoice: InvoiceRecord } {
    const db = getSqliteDb();

    return withSqliteTransaction(() => {
      const invoice = InvoiceRepo.findById(businessId, invoiceId);
      if (!invoice) throw new AppError('Invoice not found', 404, 'NOT_FOUND');
      if (invoice.status === 'cancelled') {
        throw new AppError('Cannot record payment for a cancelled invoice.', 409, 'INVOICE_CANCELLED');
      }
      if (invoice.status === 'draft') {
        throw new AppError('Issue the invoice before recording payments.', 409, 'INVOICE_DRAFT');
      }

      // Idempotency / duplicate submission prevention
      const idempotencyKey = (data.idempotencyKey || '').trim();
      if (idempotencyKey) {
        const dup = db
          .prepare('SELECT * FROM payments WHERE businessId = ? AND invoiceId = ? AND idempotencyKey = ?')
          .get(businessId, invoiceId, idempotencyKey) as any;
        if (dup) {
          throw new AppError('Duplicate payment submission detected.', 409, 'DUPLICATE_PAYMENT');
        }
      }

      const amountMinor = Math.round(Number(data.amountMinor));
      if (amountMinor <= 0) {
        throw new AppError('Payment amount must be greater than zero.', 400, 'INVALID_AMOUNT');
      }
      if (amountMinor > invoice.balanceMinor) {
        throw new AppError('Payment amount cannot exceed remaining invoice balance.', 400, 'EXCEEDS_BALANCE');
      }

      const nextPaid = invoice.paidMinor + amountMinor;
      const nextBalance = Math.max(0, invoice.totalMinor - nextPaid);
      const nextPaymentStatus = derivePaymentStatus({
        status: invoice.status,
        totalMinor: invoice.totalMinor,
        paidMinor: nextPaid,
        dueDate: invoice.dueDate,
      });

      const id = genId('pay');
      const now = nowIso();

      db.prepare(
        `INSERT INTO payments (id, businessId, invoiceId, amountMinor, currency, method, reference, idempotencyKey, notes, paidAt, recordedBy, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        businessId,
        invoiceId,
        amountMinor,
        invoice.currency,
        data.method,
        data.reference || '',
        idempotencyKey,
        data.notes || '',
        data.paidAt,
        userId,
        now
      );

      db.prepare('UPDATE invoices SET paidMinor = ?, balanceMinor = ?, paymentStatus = ?, updatedAt = ? WHERE id = ? AND businessId = ?').run(
        nextPaid,
        nextBalance,
        nextPaymentStatus,
        now,
        invoiceId,
        businessId
      );

      logAudit({
        businessId,
        userId,
        action: 'PAYMENT_RECORDED',
        entityType: 'payment',
        entityId: id,
        details: { invoiceId, invoiceNumber: invoice.invoiceNumber, amountMinor, method: data.method },
      });

      const paymentRow = db.prepare('SELECT * FROM payments WHERE id = ?').get(id) as any;
      const updatedInvoice = InvoiceRepo.findById(businessId, invoiceId)!;
      return {
        payment: mapPayment({
          ...paymentRow,
          invoiceNumber: updatedInvoice.invoiceNumber,
          customerName: updatedInvoice.customerSnapshot.name,
        }),
        invoice: updatedInvoice,
      };
    });
  },
};

export const ExpenseRepo = {
  list(
    businessId: string,
    opts: { search?: string; category?: string; startDate?: string; endDate?: string; page?: number; limit?: number }
  ) {
    const db = getSqliteDb();
    const page = Math.max(1, opts.page || 1);
    const limit = Math.min(100, Math.max(1, opts.limit || 25));
    const offset = (page - 1) * limit;

    let where = 'WHERE businessId = ?';
    const params: any[] = [businessId];

    if (opts.category && opts.category !== 'all') {
      where += ' AND category = ?';
      params.push(opts.category);
    }
    if (opts.startDate) {
      where += ' AND expenseDate >= ?';
      params.push(opts.startDate);
    }
    if (opts.endDate) {
      where += ' AND expenseDate <= ?';
      params.push(opts.endDate);
    }
    if (opts.search) {
      where += ' AND (LOWER(title) LIKE ? OR LOWER(vendor) LIKE ? OR LOWER(notes) LIKE ?)';
      const q = `%${opts.search.toLowerCase()}%`;
      params.push(q, q, q);
    }

    const agg = db
      .prepare(`SELECT COUNT(*) as cnt, COALESCE(SUM(amountMinor), 0) as totalMinor FROM expenses ${where}`)
      .get(...params) as any;
    const total = Number(agg?.cnt || 0);
    const totalAmountMinor = Number(agg?.totalMinor || 0);

    const rows = db
      .prepare(`SELECT * FROM expenses ${where} ORDER BY expenseDate DESC, createdAt DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset) as any[];

    return {
      items: rows.map(mapExpense),
      total,
      totalAmountMinor,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },

  findById(businessId: string, expenseId: string): ExpenseRecord | null {
    const db = getSqliteDb();
    const row = db
      .prepare('SELECT * FROM expenses WHERE id = ? AND businessId = ?')
      .get(expenseId, businessId) as any;
    return row ? mapExpense(row) : null;
  },

  create(businessId: string, userId: string, data: any): ExpenseRecord {
    const db = getSqliteDb();
    const business = BusinessRepo.findById(businessId);
    if (!business) throw new AppError('Business not found', 404, 'NOT_FOUND');

    const id = genId('exp');
    const now = nowIso();
    db.prepare(
      `INSERT INTO expenses (id, businessId, title, category, amountMinor, currency, expenseDate, vendor, notes, receiptUrl, createdBy, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      businessId,
      data.title,
      data.category,
      Math.round(Number(data.amountMinor)),
      business.currency,
      data.expenseDate,
      data.vendor || '',
      data.notes || '',
      data.receiptUrl || '',
      userId,
      now,
      now
    );

    logAudit({
      businessId,
      userId,
      action: 'EXPENSE_CREATED',
      entityType: 'expense',
      entityId: id,
      details: { title: data.title, amountMinor: data.amountMinor, category: data.category },
    });

    return this.findById(businessId, id)!;
  },

  update(businessId: string, userId: string, expenseId: string, patch: any): ExpenseRecord {
    const db = getSqliteDb();
    const current = this.findById(businessId, expenseId);
    if (!current) throw new AppError('Expense not found', 404, 'NOT_FOUND');

    db.prepare(
      `UPDATE expenses SET title = ?, category = ?, amountMinor = ?, expenseDate = ?, vendor = ?, notes = ?, receiptUrl = ?, updatedAt = ?
       WHERE id = ? AND businessId = ?`
    ).run(
      patch.title ?? current.title,
      patch.category ?? current.category,
      patch.amountMinor !== undefined ? Math.round(Number(patch.amountMinor)) : current.amountMinor,
      patch.expenseDate ?? current.expenseDate,
      patch.vendor ?? current.vendor,
      patch.notes ?? current.notes,
      patch.receiptUrl ?? current.receiptUrl,
      nowIso(),
      expenseId,
      businessId
    );

    logAudit({
      businessId,
      userId,
      action: 'EXPENSE_UPDATED',
      entityType: 'expense',
      entityId: expenseId,
      details: { title: patch.title ?? current.title },
    });

    return this.findById(businessId, expenseId)!;
  },

  delete(businessId: string, userId: string, expenseId: string): void {
    const db = getSqliteDb();
    const current = this.findById(businessId, expenseId);
    if (!current) throw new AppError('Expense not found', 404, 'NOT_FOUND');
    db.prepare('DELETE FROM expenses WHERE id = ? AND businessId = ?').run(expenseId, businessId);
    logAudit({
      businessId,
      userId,
      action: 'EXPENSE_DELETED',
      entityType: 'expense',
      entityId: expenseId,
      details: { title: current.title },
    });
  },
};

export const AIUsageRepo = {
  getMonthlyUsage(businessId: string): { used: number; limit: number | null; unlimited: boolean; monthKey: string } {
    const db = getSqliteDb();
    const monthKey = new Date().toISOString().slice(0, 7);
    const row = db
      .prepare('SELECT COUNT(*) as cnt FROM ai_usage WHERE businessId = ? AND monthKey = ?')
      .get(businessId, monthKey) as any;
    return {
      used: Number(row?.cnt || 0),
      limit: null,
      unlimited: true,
      monthKey,
    };
  },

  recordUsage(businessId: string, userId: string, feature: string, tokensEstimate = 350) {
    const db = getSqliteDb();
    const monthKey = new Date().toISOString().slice(0, 7);
    db.prepare(
      `INSERT INTO ai_usage (id, businessId, userId, monthKey, feature, tokensEstimate, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(genId('aiu'), businessId, userId, monthKey, feature, tokensEstimate, nowIso());
  },
};

export async function seedDemoDataIfEmpty(): Promise<void> {
  const db = getSqliteDb();
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as any;
  if (Number(countRow?.cnt || 0) > 0) return;

  console.log('[SmartBill Seed] Seeding initial demo workspaces...');

  // Business A: Apex Studio & Advisory (INR)
  const userA = await AuthRepo.createUser({
    name: 'Ananya Sharma',
    email: 'demo@smartbill.ai',
    password: 'DemoUser123',
  });

  const bizA = BusinessRepo.createForOwner(userA.id, {
    businessName: 'Apex Studio & Advisory',
    businessType: 'Consulting & Digital Services',
    email: 'billing@apexstudio.in',
    phone: '+91 98204 51290',
    website: 'https://apexstudio.in',
    address: {
      street: '402 Crescent Trade Tower, Bandra West',
      city: 'Mumbai',
      state: 'Maharashtra',
      postalCode: '400050',
      country: 'India',
    },
    country: 'India',
    currency: 'INR',
    locale: 'en-IN',
    taxSettings: {
      taxName: 'GST',
      taxRegistrationNumber: '27AABCA9012D1Z5',
      defaultTaxRate: 18,
      taxInclusive: false,
    },
    invoicePrefix: 'INV-',
    nextInvoiceNumber: 1001,
    defaultPaymentTerms: 'Net 15',
    defaultNotes: 'Thank you for partnering with Apex Studio & Advisory.',
    defaultTerms: 'Please remit payment within 15 days via NEFT/UPI referencing the invoice number.',
    onboardingCompleted: true,
  });

  const c1 = CustomerRepo.create(bizA.id, {
    name: 'Rohan Mehta',
    company: 'Veridian Retail Pvt Ltd',
    email: 'accounts@veridianretail.in',
    phone: '+91 98111 44012',
    taxNumber: '07AAACV4410K1Z2',
    address: { street: '14 Connaught Place', city: 'New Delhi', state: 'Delhi', postalCode: '110001', country: 'India' },
    notes: 'Monthly e-commerce advisory retainer client.',
  });
  const c2 = CustomerRepo.create(bizA.id, {
    name: 'Priya Nair',
    company: 'Kaveri Logistics',
    email: 'finance@kaverilogistics.com',
    phone: '+91 98450 77821',
    taxNumber: '29AABCK8821M1Z8',
    address: { street: '88 MG Road', city: 'Bengaluru', state: 'Karnataka', postalCode: '560001', country: 'India' },
    notes: 'Fleet operations dashboard client.',
  });
  const c3 = CustomerRepo.create(bizA.id, {
    name: 'Vikram Desai',
    company: 'Surya Foods & Exports',
    email: 'vikram@suryafoods.in',
    phone: '+91 98250 19234',
    taxNumber: '24AADCS3102H1Z1',
    address: { street: '21 CG Road', city: 'Ahmedabad', state: 'Gujarat', postalCode: '380009', country: 'India' },
    notes: 'Packaging & brand identity rollout.',
  });
  const c4 = CustomerRepo.create(bizA.id, {
    name: 'Clara Hoffman',
    company: 'Nordic Craft Interiors',
    email: 'clara@nordiccraft.eu',
    phone: '+49 30 5557129',
    taxNumber: 'DE310492811',
    address: { street: 'Torstrasse 112', city: 'Berlin', state: 'Berlin', postalCode: '10119', country: 'Germany' },
    notes: 'Export services (zero-rated GST).',
  });

  const p1 = ProductRepo.create(bizA.id, {
    name: 'Digital Strategy Retainer',
    sku: 'SVC-STRAT-01',
    description: 'Monthly product strategy, analytics review, and UX optimization.',
    type: 'service',
    unit: 'month',
    priceMinor: 4500000, // ₹45,000.00
    taxRate: 18,
  });
  const p2 = ProductRepo.create(bizA.id, {
    name: 'Full-Stack Web Implementation',
    sku: 'SVC-DEV-02',
    description: 'Custom web portal build, API integrations, and deployment.',
    type: 'service',
    unit: 'sprint',
    priceMinor: 6500000, // ₹65,000.00
    taxRate: 18,
  });
  const p3 = ProductRepo.create(bizA.id, {
    name: 'Brand Identity & Guidelines Kit',
    sku: 'SVC-BRD-03',
    description: 'Visual identity system, typography spec, and print-ready templates.',
    type: 'service',
    unit: 'project',
    priceMinor: 3000000, // ₹30,000.00
    taxRate: 18,
  });
  const p4 = ProductRepo.create(bizA.id, {
    name: 'POS Thermal Printer Terminal',
    sku: 'PRD-HW-04',
    description: 'Compact wireless receipt and invoice printer for retail counters.',
    type: 'product',
    unit: 'unit',
    priceMinor: 1250000, // ₹12,500.00
    taxRate: 18,
  });

  const today = new Date();
  const fmtDate = (daysOffset: number) => {
    const d = new Date(today.getTime() + daysOffset * 86400000);
    return d.toISOString().slice(0, 10);
  };

  // Invoice 1: Paid 2 months ago
  const inv1 = InvoiceRepo.create(bizA.id, userA.id, {
    customerId: c1.id,
    issueDate: fmtDate(-65),
    dueDate: fmtDate(-50),
    paymentTerms: 'Net 15',
    items: [
      { productId: p1.id, name: p1.name, description: p1.description, sku: p1.sku, unit: p1.unit, quantity: 1, unitPriceMinor: p1.priceMinor, discountType: 'percentage', discountValue: 0, taxRate: 18 },
      { productId: p4.id, name: p4.name, description: p4.description, sku: p4.sku, unit: p4.unit, quantity: 2, unitPriceMinor: p4.priceMinor, discountType: 'percentage', discountValue: 0, taxRate: 18 },
    ],
    notes: 'Delivered onboarding hardware and Q3 advisory.',
    paymentInstructions: 'UPI: apexstudio@icici | NEFT: ICICI0000412',
    issueImmediately: true,
  });
  PaymentRepo.recordPayment(bizA.id, userA.id, inv1.id, {
    amountMinor: inv1.totalMinor,
    method: 'bank_transfer',
    paidAt: fmtDate(-52),
    reference: 'NEFT-8841209',
    notes: 'Settled in full',
    idempotencyKey: 'seed-pay-1',
  });

  // Invoice 2: Paid last month
  const inv2 = InvoiceRepo.create(bizA.id, userA.id, {
    customerId: c2.id,
    issueDate: fmtDate(-35),
    dueDate: fmtDate(-20),
    paymentTerms: 'Net 15',
    items: [
      { productId: p2.id, name: p2.name, description: p2.description, sku: p2.sku, unit: p2.unit, quantity: 1, unitPriceMinor: p2.priceMinor, discountType: 'percentage', discountValue: 5, taxRate: 18 },
    ],
    notes: 'Logistics tracking sprint 1.',
    paymentInstructions: 'UPI: apexstudio@icici',
    issueImmediately: true,
  });
  PaymentRepo.recordPayment(bizA.id, userA.id, inv2.id, {
    amountMinor: inv2.totalMinor,
    method: 'upi',
    paidAt: fmtDate(-22),
    reference: 'UPI-41029384',
    notes: 'UPI settlement received',
    idempotencyKey: 'seed-pay-2',
  });

  // Invoice 3: Partial payment this month
  const inv3 = InvoiceRepo.create(bizA.id, userA.id, {
    customerId: c3.id,
    issueDate: fmtDate(-10),
    dueDate: fmtDate(10),
    paymentTerms: 'Net 20',
    items: [
      { productId: p3.id, name: p3.name, description: p3.description, sku: p3.sku, unit: p3.unit, quantity: 2, unitPriceMinor: p3.priceMinor, discountType: 'percentage', discountValue: 0, taxRate: 18 },
    ],
    notes: '50% advance received prior to final delivery.',
    paymentInstructions: 'NEFT: ICICI0000412',
    issueImmediately: true,
  });
  PaymentRepo.recordPayment(bizA.id, userA.id, inv3.id, {
    amountMinor: Math.round(inv3.totalMinor / 2),
    method: 'bank_transfer',
    paidAt: fmtDate(-8),
    reference: 'IMPS-991023',
    notes: '50% advance milestone',
    idempotencyKey: 'seed-pay-3',
  });

  // Invoice 4: Overdue invoice
  InvoiceRepo.create(bizA.id, userA.id, {
    customerId: c4.id,
    issueDate: fmtDate(-25),
    dueDate: fmtDate(-6),
    paymentTerms: 'Net 15',
    items: [
      { productId: p1.id, name: p1.name, description: 'International UX & Design Audit', sku: p1.sku, unit: p1.unit, quantity: 1, unitPriceMinor: 5200000, discountType: 'percentage', discountValue: 0, taxRate: 0 },
    ],
    notes: 'Export of services without payment of IGST.',
    paymentInstructions: 'SWIFT: ICICINBBXXX',
    issueImmediately: true,
  });

  // Invoice 5: Current unpaid issued invoice
  InvoiceRepo.create(bizA.id, userA.id, {
    customerId: c1.id,
    issueDate: fmtDate(-2),
    dueDate: fmtDate(13),
    paymentTerms: 'Net 15',
    items: [
      { productId: p1.id, name: p1.name, description: p1.description, sku: p1.sku, unit: p1.unit, quantity: 1, unitPriceMinor: p1.priceMinor, discountType: 'percentage', discountValue: 0, taxRate: 18 },
    ],
    notes: 'Monthly advisory retainer.',
    paymentInstructions: 'UPI: apexstudio@icici',
    issueImmediately: true,
  });

  // Invoice 6: Draft invoice
  InvoiceRepo.create(bizA.id, userA.id, {
    customerId: c2.id,
    issueDate: fmtDate(0),
    dueDate: fmtDate(15),
    paymentTerms: 'Net 15',
    items: [
      { productId: p2.id, name: p2.name, description: 'Sprint 2 — Warehouse Mobile Sync', sku: p2.sku, unit: p2.unit, quantity: 1, unitPriceMinor: p2.priceMinor, discountType: 'percentage', discountValue: 0, taxRate: 18 },
    ],
    notes: 'Draft prepared for review.',
    issueImmediately: false,
  });

  // Expenses for Business A
  const seedExpenses = [
    { title: 'Studio Office Lease', category: 'Rent', amountMinor: 2800000, expenseDate: fmtDate(-60), vendor: 'Crescent Commercial Realty', notes: 'Monthly studio rent' },
    { title: 'Cloud Infrastructure & Hosting', category: 'Software', amountMinor: 485000, expenseDate: fmtDate(-45), vendor: 'Google Cloud India', notes: 'Production database and compute' },
    { title: 'Studio Office Lease', category: 'Rent', amountMinor: 2800000, expenseDate: fmtDate(-30), vendor: 'Crescent Commercial Realty', notes: 'Monthly studio rent' },
    { title: 'High-Speed Fiber Internet', category: 'Internet', amountMinor: 249900, expenseDate: fmtDate(-20), vendor: 'Airtel Business', notes: 'Dedicated 500Mbps leased line' },
    { title: 'Electricity & Cooling Utility', category: 'Electricity', amountMinor: 620000, expenseDate: fmtDate(-14), vendor: 'Adani Electricity', notes: 'Studio utility bill' },
    { title: 'Studio Office Lease', category: 'Rent', amountMinor: 2800000, expenseDate: fmtDate(-3), vendor: 'Crescent Commercial Realty', notes: 'Current month lease' },
    { title: 'Client Campaign Promotion', category: 'Marketing', amountMinor: 850000, expenseDate: fmtDate(-5), vendor: 'LinkedIn Ads', notes: 'B2B lead generation' },
  ];
  for (const exp of seedExpenses) {
    ExpenseRepo.create(bizA.id, userA.id, exp);
  }

  // Business B: Northstar Digital LLC (USD) — completely isolated second tenant
  const userB = await AuthRepo.createUser({
    name: 'Marcus Vance',
    email: 'northstar@smartbill.ai',
    password: 'Northstar123',
  });
  const bizB = BusinessRepo.createForOwner(userB.id, {
    businessName: 'Northstar Digital LLC',
    businessType: 'Software Consultancy',
    email: 'finance@northstardigital.us',
    phone: '+1 (415) 555-0194',
    website: 'https://northstardigital.us',
    address: {
      street: '548 Market St, Suite 41200',
      city: 'San Francisco',
      state: 'CA',
      postalCode: '94104',
      country: 'United States',
    },
    country: 'United States',
    currency: 'USD',
    locale: 'en-US',
    taxSettings: {
      taxName: 'Sales Tax',
      taxRegistrationNumber: 'EIN 94-3829104',
      defaultTaxRate: 8.25,
      taxInclusive: false,
    },
    invoicePrefix: 'NS-',
    nextInvoiceNumber: 2001,
    defaultPaymentTerms: 'Net 30',
    onboardingCompleted: true,
  });

  const cB1 = CustomerRepo.create(bizB.id, {
    name: 'Hannah Brooks',
    company: 'Pacific Timber Co.',
    email: 'ap@pacifictimber.com',
    phone: '+1 (503) 555-0148',
  });
  const pB1 = ProductRepo.create(bizB.id, {
    name: 'Cloud Architecture Audit',
    sku: 'NS-ARC-01',
    type: 'service',
    unit: 'engagement',
    priceMinor: 420000, // $4,200.00
    taxRate: 0,
  });
  InvoiceRepo.create(bizB.id, userB.id, {
    customerId: cB1.id,
    issueDate: fmtDate(-5),
    dueDate: fmtDate(25),
    paymentTerms: 'Net 30',
    items: [
      { productId: pB1.id, name: pB1.name, sku: pB1.sku, unit: pB1.unit, quantity: 1, unitPriceMinor: pB1.priceMinor, discountType: 'percentage', discountValue: 0, taxRate: 0 },
    ],
    issueImmediately: true,
  });
}
