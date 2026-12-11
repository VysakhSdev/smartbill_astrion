import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import mongoose from 'mongoose';
import { env } from './env.ts';

let sqliteDb: DatabaseSync | null = null;
let usingMongo = false;

export function isUsingMongo(): boolean {
  return usingMongo;
}

export function getSqliteDb(): DatabaseSync {
  if (!sqliteDb) {
    throw new Error('SQLite database has not been initialized.');
  }
  return sqliteDb;
}

export async function initDatabase(): Promise<void> {
  if (env.MONGODB_URI) {
    try {
      await mongoose.connect(env.MONGODB_URI, {
        serverSelectionTimeoutMS: 3000,
        connectTimeoutMS: 3000,
      });
      usingMongo = true;
      console.log('[SmartBill DB] Connected to MongoDB via Mongoose');
      return;
    } catch (err) {
      console.warn('[SmartBill DB] MongoDB connection failed, falling back to local SQLite store:', (err as Error).message);
    }
  }

  let dataDir = process.env.SMARTBILL_DATA_DIR
    ? path.resolve(process.env.SMARTBILL_DATA_DIR)
    : path.resolve(process.cwd(), 'data');
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    fs.accessSync(dataDir, fs.constants.W_OK);
  } catch {
    dataDir = path.join(os.tmpdir(), 'smartbill-data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
  }
  const dbPath = path.join(dataDir, 'smartbill.db');
  sqliteDb = new DatabaseSync(dbPath);
  sqliteDb.exec('PRAGMA journal_mode = WAL;');
  sqliteDb.exec('PRAGMA foreign_keys = ON;');

  sqliteDb.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      passwordHash TEXT NOT NULL,
      isEmailVerified INTEGER NOT NULL DEFAULT 0,
      verificationToken TEXT DEFAULT '',
      resetToken TEXT DEFAULT '',
      resetTokenExpiresAt TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      theme TEXT NOT NULL DEFAULT 'light',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS businesses (
      id TEXT PRIMARY KEY,
      ownerId TEXT NOT NULL UNIQUE,
      businessName TEXT NOT NULL,
      businessType TEXT NOT NULL DEFAULT 'Services',
      logo TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      website TEXT NOT NULL DEFAULT '',
      addressJson TEXT NOT NULL DEFAULT '{}',
      country TEXT NOT NULL DEFAULT 'India',
      currency TEXT NOT NULL DEFAULT 'INR',
      locale TEXT NOT NULL DEFAULT 'en-IN',
      taxSettingsJson TEXT NOT NULL DEFAULT '{}',
      invoicePrefix TEXT NOT NULL DEFAULT 'INV-',
      nextInvoiceNumber INTEGER NOT NULL DEFAULT 1001,
      defaultPaymentTerms TEXT NOT NULL DEFAULT 'Net 15',
      defaultNotes TEXT NOT NULL DEFAULT '',
      defaultTerms TEXT NOT NULL DEFAULT '',
      onboardingCompleted INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (ownerId) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      businessId TEXT NOT NULL,
      name TEXT NOT NULL,
      company TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      taxNumber TEXT NOT NULL DEFAULT '',
      addressJson TEXT NOT NULL DEFAULT '{}',
      notes TEXT NOT NULL DEFAULT '',
      isActive INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (businessId) REFERENCES businesses(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_customers_business ON customers(businessId, isActive);

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      businessId TEXT NOT NULL,
      name TEXT NOT NULL,
      sku TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      type TEXT NOT NULL DEFAULT 'service',
      unit TEXT NOT NULL DEFAULT 'unit',
      priceMinor INTEGER NOT NULL DEFAULT 0,
      taxRate REAL NOT NULL DEFAULT 0,
      isActive INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (businessId) REFERENCES businesses(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_products_business ON products(businessId, isActive);

    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,
      businessId TEXT NOT NULL,
      customerId TEXT NOT NULL,
      invoiceNumber TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      paymentStatus TEXT NOT NULL DEFAULT 'unpaid',
      customerSnapshotJson TEXT NOT NULL,
      businessSnapshotJson TEXT NOT NULL,
      itemsJson TEXT NOT NULL,
      currency TEXT NOT NULL,
      invoiceDiscountType TEXT NOT NULL DEFAULT 'percentage',
      invoiceDiscountValue REAL NOT NULL DEFAULT 0,
      subtotalMinor INTEGER NOT NULL,
      discountMinor INTEGER NOT NULL DEFAULT 0,
      taxTotalMinor INTEGER NOT NULL DEFAULT 0,
      totalMinor INTEGER NOT NULL,
      paidMinor INTEGER NOT NULL DEFAULT 0,
      balanceMinor INTEGER NOT NULL,
      issueDate TEXT NOT NULL,
      dueDate TEXT NOT NULL,
      paymentTerms TEXT NOT NULL DEFAULT 'Net 15',
      notes TEXT NOT NULL DEFAULT '',
      paymentInstructions TEXT NOT NULL DEFAULT '',
      terms TEXT NOT NULL DEFAULT '',
      shareToken TEXT NOT NULL UNIQUE,
      createdBy TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      UNIQUE(businessId, invoiceNumber),
      FOREIGN KEY (businessId) REFERENCES businesses(id) ON DELETE CASCADE,
      FOREIGN KEY (customerId) REFERENCES customers(id)
    );
    CREATE INDEX IF NOT EXISTS idx_invoices_business_status ON invoices(businessId, status, issueDate);

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      businessId TEXT NOT NULL,
      invoiceId TEXT NOT NULL,
      amountMinor INTEGER NOT NULL,
      currency TEXT NOT NULL,
      method TEXT NOT NULL,
      reference TEXT NOT NULL DEFAULT '',
      idempotencyKey TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      paidAt TEXT NOT NULL,
      recordedBy TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      FOREIGN KEY (businessId) REFERENCES businesses(id) ON DELETE CASCADE,
      FOREIGN KEY (invoiceId) REFERENCES invoices(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_payments_business ON payments(businessId, paidAt);

    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      businessId TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      amountMinor INTEGER NOT NULL,
      currency TEXT NOT NULL,
      expenseDate TEXT NOT NULL,
      vendor TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      receiptUrl TEXT NOT NULL DEFAULT '',
      createdBy TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (businessId) REFERENCES businesses(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_expenses_business_date ON expenses(businessId, expenseDate);

    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      businessId TEXT NOT NULL UNIQUE,
      plan TEXT NOT NULL DEFAULT 'free',
      status TEXT NOT NULL DEFAULT 'active',
      provider TEXT NOT NULL DEFAULT 'none',
      monthlyInvoiceLimit INTEGER NOT NULL DEFAULT -1,
      customerLimit INTEGER NOT NULL DEFAULT -1,
      aiMonthlyLimit INTEGER NOT NULL DEFAULT -1,
      currentPeriodEnd TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (businessId) REFERENCES businesses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      businessId TEXT NOT NULL,
      userId TEXT NOT NULL,
      action TEXT NOT NULL,
      entityType TEXT NOT NULL,
      entityId TEXT NOT NULL,
      detailsJson TEXT NOT NULL DEFAULT '{}',
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_usage (
      id TEXT PRIMARY KEY,
      businessId TEXT NOT NULL,
      userId TEXT NOT NULL,
      monthKey TEXT NOT NULL,
      feature TEXT NOT NULL,
      tokensEstimate INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_ai_usage_month ON ai_usage(businessId, monthKey);
  `);

  sqliteDb.exec(`
    UPDATE subscriptions
    SET plan = 'free',
        status = 'active',
        provider = 'none',
        monthlyInvoiceLimit = -1,
        customerLimit = -1,
        aiMonthlyLimit = -1;
  `);

  console.log('[SmartBill DB] SQLite local persistence ready at', dbPath);
}
