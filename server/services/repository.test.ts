import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { initDatabase } from '../config/database.ts';
import {
  AuthRepo,
  BusinessRepo,
  CustomerRepo,
  ExpenseRepo,
  InvoiceRepo,
  PaymentRepo,
  ProductRepo,
  seedDemoDataIfEmpty,
} from './repository.ts';
import { generateInvoicePdfBuffer } from './pdfService.ts';

test('SmartBill multi-tenant repository enforces isolation, atomic invoice numbering, and payment rules', async (t) => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smartbill-test-'));
  process.env.SMARTBILL_DATA_DIR = tempDir;
  t.after(() => {
    delete process.env.SMARTBILL_DATA_DIR;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  await initDatabase();
  await seedDemoDataIfEmpty();

  const suffix = Date.now();
  const user1 = await AuthRepo.createUser({
    name: 'Test Owner One',
    email: `owner1_${suffix}@example.com`,
    password: 'Password123',
  });
  const biz1 = BusinessRepo.createForOwner(user1.id, {
    businessName: 'Test Biz One',
    email: 'biz1@example.com',
    currency: 'USD',
    locale: 'en-US',
    invoicePrefix: 'T1-',
    nextInvoiceNumber: 500,
  });

  const user2 = await AuthRepo.createUser({
    name: 'Test Owner Two',
    email: `owner2_${suffix}@example.com`,
    password: 'Password123',
  });
  const biz2 = BusinessRepo.createForOwner(user2.id, {
    businessName: 'Test Biz Two',
    email: 'biz2@example.com',
    currency: 'INR',
    locale: 'en-IN',
    invoicePrefix: 'T2-',
    nextInvoiceNumber: 900,
  });

  const cust1 = CustomerRepo.create(biz1.id, {
    name: 'Alice Client',
    email: 'alice@client.com',
  });
  const prod1 = ProductRepo.create(biz1.id, {
    name: 'Advisory Package',
    type: 'service',
    priceMinor: 100000, // $1,000.00
    taxRate: 10,
  });

  // Tenant isolation check: biz2 must NOT see biz1's customer or product
  assert.equal(CustomerRepo.findById(biz2.id, cust1.id), null);
  assert.equal(ProductRepo.findById(biz2.id, prod1.id), null);

  // Create two invoices sequentially and verify atomic numbering
  const invA = InvoiceRepo.create(biz1.id, user1.id, {
    customerId: cust1.id,
    issueDate: '2026-12-01',
    dueDate: '2026-12-16',
    items: [
      {
        productId: prod1.id,
        name: prod1.name,
        quantity: 1,
        unitPriceMinor: prod1.priceMinor,
        discountType: 'percentage',
        discountValue: 0,
        taxRate: 10,
      },
    ],
    issueImmediately: true,
  });
  const invB = InvoiceRepo.create(biz1.id, user1.id, {
    customerId: cust1.id,
    issueDate: '2026-12-02',
    dueDate: '2026-12-17',
    items: [
      {
        productId: prod1.id,
        name: prod1.name,
        quantity: 2,
        unitPriceMinor: prod1.priceMinor,
        discountType: 'percentage',
        discountValue: 0,
        taxRate: 10,
      },
    ],
    issueImmediately: false,
  });

  assert.equal(invA.invoiceNumber, 'T1-500');
  assert.equal(invB.invoiceNumber, 'T1-501');
  assert.equal(invA.totalMinor, 110000); // $1,000 + 10% tax

  // Issued invoice cannot be edited
  assert.throws(() => {
    InvoiceRepo.updateDraft(biz1.id, user1.id, invA.id, { notes: 'Silently changed' });
  });

  // Partial payment + duplicate prevention + full payment
  const p1 = PaymentRepo.recordPayment(biz1.id, user1.id, invA.id, {
    amountMinor: 50000,
    method: 'card',
    paidAt: '2026-12-02',
    idempotencyKey: `idem-${suffix}`,
  });
  assert.equal(p1.invoice.balanceMinor, 60000);
  assert.equal(p1.invoice.paymentStatus, 'partial');

  // Duplicate idempotencyKey blocked
  assert.throws(() => {
    PaymentRepo.recordPayment(biz1.id, user1.id, invA.id, {
      amountMinor: 50000,
      method: 'card',
      paidAt: '2026-12-02',
      idempotencyKey: `idem-${suffix}`,
    });
  });

  // Remaining full payment
  const p2 = PaymentRepo.recordPayment(biz1.id, user1.id, invA.id, {
    amountMinor: 60000,
    method: 'bank_transfer',
    paidAt: '2026-12-02',
  });
  assert.equal(p2.invoice.balanceMinor, 0);
  assert.equal(p2.invoice.paymentStatus, 'paid');

  // Tenant isolation on invoice & expense
  assert.equal(InvoiceRepo.findById(biz2.id, invA.id), null);
  const exp1 = ExpenseRepo.create(biz1.id, user1.id, {
    title: 'Domain Renewal',
    category: 'Software',
    amountMinor: 2500,
    expenseDate: '2026-12-01',
  });
  assert.equal(ExpenseRepo.findById(biz2.id, exp1.id), null);

  // PDF generation returns valid PDF header
  const pdfBuf = await generateInvoicePdfBuffer(p2.invoice);
  assert.equal(pdfBuf.subarray(0, 5).toString('utf8'), '%PDF-');
});
