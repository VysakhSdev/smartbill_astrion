import test from 'node:test';
import assert from 'node:assert/strict';
import {
  toMinorUnits,
  fromMinorUnits,
  formatMoney,
  computeLineItem,
  computeInvoiceTotals,
  derivePaymentStatus,
} from './invoiceMath';

test('currency minor unit conversions respect 0, 2, and 3 decimal currencies', () => {
  assert.equal(toMinorUnits(125.5, 'INR'), 12550);
  assert.equal(toMinorUnits(1000, 'JPY'), 1000);
  assert.equal(toMinorUnits(12.345, 'KWD'), 12345);
  assert.equal(fromMinorUnits(12550, 'USD'), 125.5);
  assert.equal(fromMinorUnits(1000, 'JPY'), 1000);
  assert.equal(fromMinorUnits(12345, 'BHD'), 12.345);
  assert.ok(formatMoney(150000, 'INR', 'en-IN').includes('1,500.00'));
});

test('computeLineItem computes subtotal, percentage/fixed discount, tax, and total accurately', () => {
  const item = computeLineItem({
    name: 'Consulting Retainer',
    quantity: 2,
    unitPriceMinor: 50000, // 500.00
    discountType: 'percentage',
    discountValue: 10, // 10% -> 100.00 off
    taxRate: 18, // 18% of 900.00 -> 162.00
  });
  assert.equal(item.lineSubtotalMinor, 100000);
  assert.equal(item.lineDiscountMinor, 10000);
  assert.equal(item.lineTaxableMinor, 90000);
  assert.equal(item.lineTaxMinor, 16200);
  assert.equal(item.lineTotalMinor, 106200);
});

test('computeInvoiceTotals aggregates line items and calculates remaining balance', () => {
  const result = computeInvoiceTotals({
    items: [
      {
        name: 'UI Design',
        quantity: 1,
        unitPriceMinor: 100000,
        discountType: 'fixed',
        discountValue: 5000,
        taxRate: 18,
      },
      {
        name: 'Development',
        quantity: 2,
        unitPriceMinor: 50000,
        discountType: 'percentage',
        discountValue: 0,
        taxRate: 18,
      },
    ],
    paidMinor: 80000,
  });

  // Item 1: 100000 - 5000 = 95000 taxable; 18% tax = 17100; total = 112100
  // Item 2: 100000 taxable; 18% tax = 18000; total = 118000
  assert.equal(result.subtotalMinor, 200000);
  assert.equal(result.discountMinor, 5000);
  assert.equal(result.taxTotalMinor, 35100);
  assert.equal(result.totalMinor, 230100);
  assert.equal(result.paidMinor, 80000);
  assert.equal(result.balanceMinor, 150100);
});

test('derivePaymentStatus handles unpaid, partial, paid, and overdue rules', () => {
  const future = '2099-12-31';
  const past = '2020-01-01';

  assert.equal(
    derivePaymentStatus({ status: 'issued', totalMinor: 10000, paidMinor: 0, dueDate: future }),
    'unpaid'
  );
  assert.equal(
    derivePaymentStatus({ status: 'issued', totalMinor: 10000, paidMinor: 4000, dueDate: future }),
    'partial'
  );
  assert.equal(
    derivePaymentStatus({ status: 'issued', totalMinor: 10000, paidMinor: 10000, dueDate: past }),
    'paid'
  );
  assert.equal(
    derivePaymentStatus({ status: 'issued', totalMinor: 10000, paidMinor: 2000, dueDate: past }),
    'overdue'
  );
});
