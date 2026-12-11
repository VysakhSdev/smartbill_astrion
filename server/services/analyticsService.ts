import { getSqliteDb } from '../config/database.ts';
import { derivePaymentStatus } from '../../shared/invoiceMath.ts';

export interface DateRangeFilter {
  range?: string;
  startDate?: string;
  endDate?: string;
}

export function resolveDateBounds(filter: DateRangeFilter): { startDate: string; endDate: string } {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);

  if (filter.range === 'custom' && filter.startDate && filter.endDate) {
    return { startDate: filter.startDate, endDate: filter.endDate };
  }
  if (filter.range === 'today') {
    return { startDate: today, endDate: today };
  }
  if (filter.range === 'week') {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const day = d.getUTCDay();
    const diff = d.getUTCDate() - day + (day === 0 ? -6 : 1);
    d.setUTCDate(diff);
    return { startDate: d.toISOString().slice(0, 10), endDate: today };
  }
  if (filter.range === 'month') {
    return { startDate: `${today.slice(0, 7)}-01`, endDate: today };
  }
  if (filter.range === 'last_month') {
    const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    const last = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0));
    return { startDate: first.toISOString().slice(0, 10), endDate: last.toISOString().slice(0, 10) };
  }
  if (filter.range === 'year') {
    return { startDate: `${today.slice(0, 4)}-01-01`, endDate: today };
  }
  // Default: all-time / last 12 months
  const yearAgo = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
  return { startDate: filter.startDate || yearAgo.toISOString().slice(0, 10), endDate: filter.endDate || today };
}

export function getDashboardSummary(businessId: string, filter: DateRangeFilter) {
  const db = getSqliteDb();
  const bounds = resolveDateBounds(filter);

  const invoices = db
    .prepare('SELECT * FROM invoices WHERE businessId = ? ORDER BY issueDate DESC, createdAt DESC')
    .all(businessId) as any[];

  const payments = db
    .prepare(
      `SELECT p.*, i.invoiceNumber, i.customerSnapshotJson
       FROM payments p
       JOIN invoices i ON i.id = p.invoiceId
       WHERE p.businessId = ?
       ORDER BY p.paidAt DESC, p.createdAt DESC`
    )
    .all(businessId) as any[];

  const expenses = db
    .prepare('SELECT * FROM expenses WHERE businessId = ? ORDER BY expenseDate DESC, createdAt DESC')
    .all(businessId) as any[];

  const customers = db
    .prepare('SELECT * FROM customers WHERE businessId = ? AND isActive = 1 ORDER BY createdAt DESC')
    .all(businessId) as any[];

  const scopedInvoices = invoices.filter(
    (inv) => inv.issueDate >= bounds.startDate && inv.issueDate <= bounds.endDate
  );
  const scopedPayments = payments.filter(
    (p) => p.paidAt >= bounds.startDate && p.paidAt <= bounds.endDate
  );
  const scopedExpenses = expenses.filter(
    (e) => e.expenseDate >= bounds.startDate && e.expenseDate <= bounds.endDate
  );

  let totalInvoicedMinor = 0;
  let outstandingMinor = 0;
  let overdueMinor = 0;
  let paidInvoicesCount = 0;
  let pendingInvoicesCount = 0;

  const statusBreakdown = {
    paid: 0,
    partial: 0,
    unpaid: 0,
    overdue: 0,
    draft: 0,
    cancelled: 0,
  };

  for (const inv of scopedInvoices) {
    if (inv.status === 'cancelled') {
      statusBreakdown.cancelled += 1;
      continue;
    }
    if (inv.status === 'draft') {
      statusBreakdown.draft += 1;
      continue;
    }

    const totalMinor = Number(inv.totalMinor);
    const paidMinor = Number(inv.paidMinor);
    const balanceMinor = Number(inv.balanceMinor);
    const pStatus = derivePaymentStatus({
      status: inv.status,
      totalMinor,
      paidMinor,
      dueDate: inv.dueDate,
    });

    totalInvoicedMinor += totalMinor;
    outstandingMinor += balanceMinor;

    if (pStatus === 'paid') {
      paidInvoicesCount += 1;
      statusBreakdown.paid += 1;
    } else if (pStatus === 'overdue') {
      overdueMinor += balanceMinor;
      pendingInvoicesCount += 1;
      statusBreakdown.overdue += 1;
    } else if (pStatus === 'partial') {
      pendingInvoicesCount += 1;
      statusBreakdown.partial += 1;
    } else {
      pendingInvoicesCount += 1;
      statusBreakdown.unpaid += 1;
    }
  }

  const amountCollectedMinor = scopedPayments.reduce((sum, p) => sum + Number(p.amountMinor), 0);
  const totalExpensesMinor = scopedExpenses.reduce((sum, e) => sum + Number(e.amountMinor), 0);

  // Build 6-month revenue vs expenses series
  const monthlyMap = new Map<string, { month: string; label: string; invoicedMinor: number; collectedMinor: number; expensesMinor: number }>();
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = d.toISOString().slice(0, 7);
    const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
    monthlyMap.set(key, { month: key, label, invoicedMinor: 0, collectedMinor: 0, expensesMinor: 0 });
  }

  for (const inv of invoices) {
    if (inv.status !== 'issued') continue;
    const key = String(inv.issueDate).slice(0, 7);
    const bucket = monthlyMap.get(key);
    if (bucket) bucket.invoicedMinor += Number(inv.totalMinor);
  }
  for (const p of payments) {
    const key = String(p.paidAt).slice(0, 7);
    const bucket = monthlyMap.get(key);
    if (bucket) bucket.collectedMinor += Number(p.amountMinor);
  }
  for (const e of expenses) {
    const key = String(e.expenseDate).slice(0, 7);
    const bucket = monthlyMap.get(key);
    if (bucket) bucket.expensesMinor += Number(e.amountMinor);
  }

  const recentInvoices = invoices.slice(0, 5).map((inv) => {
    const snap = JSON.parse(inv.customerSnapshotJson || '{}');
    return {
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      customerName: snap.name || 'Customer',
      company: snap.company || '',
      totalMinor: Number(inv.totalMinor),
      balanceMinor: Number(inv.balanceMinor),
      currency: inv.currency,
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      status: inv.status,
      paymentStatus: derivePaymentStatus({
        status: inv.status,
        totalMinor: Number(inv.totalMinor),
        paidMinor: Number(inv.paidMinor),
        dueDate: inv.dueDate,
      }),
    };
  });

  const recentPayments = payments.slice(0, 5).map((p) => {
    const snap = JSON.parse(p.customerSnapshotJson || '{}');
    return {
      id: p.id,
      invoiceId: p.invoiceId,
      invoiceNumber: p.invoiceNumber,
      customerName: snap.name || 'Customer',
      amountMinor: Number(p.amountMinor),
      currency: p.currency,
      method: p.method,
      paidAt: p.paidAt,
    };
  });

  const recentExpenses = expenses.slice(0, 5).map((e) => ({
    id: e.id,
    title: e.title,
    category: e.category,
    amountMinor: Number(e.amountMinor),
    currency: e.currency,
    expenseDate: e.expenseDate,
    vendor: e.vendor,
  }));

  const recentCustomers = customers.slice(0, 5).map((c) => ({
    id: c.id,
    name: c.name,
    company: c.company,
    email: c.email,
    createdAt: c.createdAt,
  }));

  return {
    bounds,
    kpis: {
      totalInvoicedMinor,
      amountCollectedMinor,
      outstandingMinor,
      overdueMinor,
      totalExpensesMinor,
      totalCustomers: customers.length,
      totalInvoices: paidInvoicesCount + pendingInvoicesCount,
      draftInvoices: statusBreakdown.draft,
      cancelledInvoices: statusBreakdown.cancelled,
      paidInvoices: paidInvoicesCount,
      pendingInvoices: pendingInvoicesCount,
    },
    charts: {
      monthlySeries: Array.from(monthlyMap.values()),
      statusDistribution: [
        { name: 'Paid', value: statusBreakdown.paid, color: '#16A34A' },
        { name: 'Partial', value: statusBreakdown.partial, color: '#2563EB' },
        { name: 'Unpaid', value: statusBreakdown.unpaid, color: '#D97706' },
        { name: 'Overdue', value: statusBreakdown.overdue, color: '#DC2626' },
        { name: 'Draft', value: statusBreakdown.draft, color: '#6B7280' },
      ].filter((s) => s.value > 0),
    },
    recentActivity: {
      invoices: recentInvoices,
      payments: recentPayments,
      expenses: recentExpenses,
      customers: recentCustomers,
    },
  };
}

export function getFinancialReports(businessId: string, filter: DateRangeFilter) {
  const db = getSqliteDb();
  const bounds = resolveDateBounds(filter);

  const invoices = db
    .prepare('SELECT * FROM invoices WHERE businessId = ? ORDER BY issueDate DESC')
    .all(businessId) as any[];
  const payments = db
    .prepare(
      `SELECT p.*, i.invoiceNumber, i.customerSnapshotJson
       FROM payments p
       JOIN invoices i ON i.id = p.invoiceId
       WHERE p.businessId = ?
       ORDER BY p.paidAt DESC`
    )
    .all(businessId) as any[];
  const expenses = db
    .prepare('SELECT * FROM expenses WHERE businessId = ? ORDER BY expenseDate DESC')
    .all(businessId) as any[];

  const scopedInvoices = invoices.filter(
    (inv) => inv.status === 'issued' && inv.issueDate >= bounds.startDate && inv.issueDate <= bounds.endDate
  );
  const scopedPayments = payments.filter(
    (p) => p.paidAt >= bounds.startDate && p.paidAt <= bounds.endDate
  );
  const scopedExpenses = expenses.filter(
    (e) => e.expenseDate >= bounds.startDate && e.expenseDate <= bounds.endDate
  );

  // Monthly overview
  const monthlyMap = new Map<string, { month: string; invoicedMinor: number; collectedMinor: number; expensesMinor: number; netOperatingMinor: number }>();
  const ensureMonth = (m: string) => {
    if (!monthlyMap.has(m)) {
      monthlyMap.set(m, { month: m, invoicedMinor: 0, collectedMinor: 0, expensesMinor: 0, netOperatingMinor: 0 });
    }
    return monthlyMap.get(m)!;
  };
  for (const inv of scopedInvoices) {
    ensureMonth(String(inv.issueDate).slice(0, 7)).invoicedMinor += Number(inv.totalMinor);
  }
  for (const p of scopedPayments) {
    ensureMonth(String(p.paidAt).slice(0, 7)).collectedMinor += Number(p.amountMinor);
  }
  for (const e of scopedExpenses) {
    ensureMonth(String(e.expenseDate).slice(0, 7)).expensesMinor += Number(e.amountMinor);
  }
  const monthlyOverview = Array.from(monthlyMap.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((row) => ({
      ...row,
      netOperatingMinor: row.collectedMinor - row.expensesMinor,
    }));

  // Expenses by category
  const catMap = new Map<string, { category: string; totalMinor: number; count: number }>();
  for (const e of scopedExpenses) {
    const cur = catMap.get(e.category) || { category: e.category, totalMinor: 0, count: 0 };
    cur.totalMinor += Number(e.amountMinor);
    cur.count += 1;
    catMap.set(e.category, cur);
  }

  // Customer-wise revenue
  const custMap = new Map<string, { customerId: string; customerName: string; company: string; invoicedMinor: number; collectedMinor: number; outstandingMinor: number; invoiceCount: number }>();
  for (const inv of scopedInvoices) {
    const snap = JSON.parse(inv.customerSnapshotJson || '{}');
    const cur = custMap.get(inv.customerId) || {
      customerId: inv.customerId,
      customerName: snap.name || 'Customer',
      company: snap.company || '',
      invoicedMinor: 0,
      collectedMinor: 0,
      outstandingMinor: 0,
      invoiceCount: 0,
    };
    cur.invoicedMinor += Number(inv.totalMinor);
    cur.collectedMinor += Number(inv.paidMinor);
    cur.outstandingMinor += Number(inv.balanceMinor);
    cur.invoiceCount += 1;
    custMap.set(inv.customerId, cur);
  }

  // Outstanding & Overdue invoices (current open receivables)
  const outstandingInvoices: any[] = [];
  const overdueInvoices: any[] = [];
  for (const inv of invoices) {
    if (inv.status !== 'issued' || Number(inv.balanceMinor) <= 0) continue;
    const snap = JSON.parse(inv.customerSnapshotJson || '{}');
    const pStatus = derivePaymentStatus({
      status: inv.status,
      totalMinor: Number(inv.totalMinor),
      paidMinor: Number(inv.paidMinor),
      dueDate: inv.dueDate,
    });
    const item = {
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      customerName: snap.name || 'Customer',
      company: snap.company || '',
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      totalMinor: Number(inv.totalMinor),
      paidMinor: Number(inv.paidMinor),
      balanceMinor: Number(inv.balanceMinor),
      currency: inv.currency,
      paymentStatus: pStatus,
    };
    outstandingInvoices.push(item);
    if (pStatus === 'overdue') {
      overdueInvoices.push(item);
    }
  }

  const totalInvoicedMinor = scopedInvoices.reduce((s, i) => s + Number(i.totalMinor), 0);
  const totalCollectedMinor = scopedPayments.reduce((s, p) => s + Number(p.amountMinor), 0);
  const totalExpensesMinor = scopedExpenses.reduce((s, e) => s + Number(e.amountMinor), 0);

  return {
    bounds,
    disclaimer:
      'Management summary only: revenue-minus-expense figures represent cashflow estimates based on recorded payments and expenses, not audited accounting or formal tax filings.',
    totals: {
      totalInvoicedMinor,
      totalCollectedMinor,
      totalExpensesMinor,
      netCashflowMinor: totalCollectedMinor - totalExpensesMinor,
      outstandingMinor: outstandingInvoices.reduce((s, i) => s + i.balanceMinor, 0),
      overdueMinor: overdueInvoices.reduce((s, i) => s + i.balanceMinor, 0),
    },
    monthlyOverview,
    expensesByCategory: Array.from(catMap.values()).sort((a, b) => b.totalMinor - a.totalMinor),
    customerRevenue: Array.from(custMap.values()).sort((a, b) => b.invoicedMinor - a.invoicedMinor),
    outstandingInvoices,
    overdueInvoices,
    paymentHistory: scopedPayments.map((p) => {
      const snap = JSON.parse(p.customerSnapshotJson || '{}');
      return {
        id: p.id,
        invoiceId: p.invoiceId,
        invoiceNumber: p.invoiceNumber,
        customerName: snap.name || 'Customer',
        amountMinor: Number(p.amountMinor),
        currency: p.currency,
        method: p.method,
        reference: p.reference,
        paidAt: p.paidAt,
      };
    }),
  };
}
