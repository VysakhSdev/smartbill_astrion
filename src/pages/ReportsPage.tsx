import React, { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiRequest } from '../services/api';
import { formatMoney, fromMinorUnits } from '../../shared/invoiceMath';
import { Button, Card, SkeletonRows, selectClassName, inputClassName } from '../components/ui/Primitives';

export default function ReportsPage() {
  const { business } = useAuth();
  const { notify } = useToast();

  const [range, setRange] = useState('year');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [activeTab, setActiveTab] = useState<'overview' | 'customers' | 'expenses' | 'receivables' | 'payments'>('overview');
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const currency = business?.currency || 'INR';
  const locale = business?.locale || 'en-IN';
  const fmt = (m: number) => formatMoney(m || 0, currency, locale);

  useEffect(() => {
    if (range === 'custom' && (!startDate || !endDate)) return;
    setLoading(true);
    const qs = new URLSearchParams({ range });
    if (range === 'custom') {
      qs.set('startDate', startDate);
      qs.set('endDate', endDate);
    }
    apiRequest(`/reports/monthly?${qs.toString()}`)
      .then((res) => setReport(res))
      .catch((err) => notify(err.message || 'Failed to load reports', 'error'))
      .finally(() => setLoading(false));
  }, [range, startDate, endDate, notify]);

  const exportCsv = () => {
    if (!report) return;
    let headers: string[] = [];
    let rows: string[][] = [];
    let filename = `smartbill-${activeTab}.csv`;

    if (activeTab === 'overview') {
      headers = ['Month', 'Invoiced', 'Collected', 'Expenses', 'Net Cashflow'];
      rows = report.monthlyOverview.map((r: any) => [
        r.month,
        String(fromMinorUnits(r.invoicedMinor, currency)),
        String(fromMinorUnits(r.collectedMinor, currency)),
        String(fromMinorUnits(r.expensesMinor, currency)),
        String(fromMinorUnits(r.netOperatingMinor, currency)),
      ]);
    } else if (activeTab === 'customers') {
      headers = ['Customer', 'Company', 'Invoices', 'Invoiced', 'Collected', 'Outstanding'];
      rows = report.customerRevenue.map((c: any) => [
        c.customerName,
        c.company,
        String(c.invoiceCount),
        String(fromMinorUnits(c.invoicedMinor, currency)),
        String(fromMinorUnits(c.collectedMinor, currency)),
        String(fromMinorUnits(c.outstandingMinor, currency)),
      ]);
    } else if (activeTab === 'expenses') {
      headers = ['Category', 'Entries', 'Total'];
      rows = report.expensesByCategory.map((e: any) => [
        e.category,
        String(e.count),
        String(fromMinorUnits(e.totalMinor, currency)),
      ]);
    } else if (activeTab === 'receivables') {
      headers = ['Invoice', 'Customer', 'Issue Date', 'Due Date', 'Status', 'Balance Due'];
      rows = report.outstandingInvoices.map((i: any) => [
        i.invoiceNumber,
        i.customerName,
        i.issueDate,
        i.dueDate,
        i.paymentStatus,
        String(fromMinorUnits(i.balanceMinor, currency)),
      ]);
    } else {
      headers = ['Date', 'Invoice', 'Customer', 'Method', 'Reference', 'Amount'];
      rows = report.paymentHistory.map((p: any) => [
        p.paidAt,
        p.invoiceNumber,
        p.customerName,
        p.method,
        p.reference,
        String(fromMinorUnits(p.amountMinor, currency)),
      ]);
    }

    const csvContent = [headers, ...rows]
      .map((line) => line.map((cell) => `"${String(cell || '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify(`Exported ${filename}`, 'success');
  };

  const chartData = (report?.monthlyOverview || []).map((m: any) => ({
    month: m.month,
    Collected: fromMinorUnits(m.collectedMinor, currency),
    Expenses: fromMinorUnits(m.expensesMinor, currency),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between no-print">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#172554] dark:text-white">
            Reports & Analytics
          </h1>
          <p className="mt-1 text-sm text-[#6B7280] dark:text-slate-400">
            Revenue, cash collections, customer performance, and expense breakdowns
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Report date range"
            value={range}
            onChange={(e) => setRange(e.target.value)}
            className={`${selectClassName} w-auto`}
          >
            <option value="month">This Month</option>
            <option value="last_month">Last Month</option>
            <option value="year">This Year</option>
            <option value="custom">Custom Range</option>
          </select>
          {range === 'custom' && (
            <>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={`${inputClassName} w-auto`}
              />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className={`${inputClassName} w-auto`}
              />
            </>
          )}
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={!report}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <p className="text-xs text-[#6B7280]">Invoiced Volume</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl font-bold text-[#172554] dark:text-white">
            {fmt(report?.totals?.totalInvoicedMinor)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#6B7280]">Cash Collected</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl font-bold text-[#16A34A]">
            {fmt(report?.totals?.totalCollectedMinor)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#6B7280]">Recorded Expenses</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl font-bold text-[#DC2626]">
            {fmt(report?.totals?.totalExpensesMinor)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#6B7280]">Net Operating Cashflow</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl font-bold text-[#2563EB]">
            {fmt(report?.totals?.netCashflowMinor)}
          </p>
        </Card>
      </div>

      {/* Disclaimer */}
      <div className="rounded-xl border border-[#E5E7EB] dark:border-slate-800 bg-[#EFF6FF]/70 dark:bg-slate-900 px-4 py-3 text-xs text-[#172554] dark:text-slate-300">
        {report?.disclaimer ||
          'Management summary only: revenue-minus-expense figures represent cashflow estimates based on recorded payments and expenses, not audited accounting or tax calculations.'}
      </div>

      {/* Sub-Report Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 w-fit no-print">
        {[
          { key: 'overview', label: 'Monthly Overview' },
          { key: 'customers', label: 'Customer Revenue' },
          { key: 'expenses', label: 'Expense Breakdown' },
          { key: 'receivables', label: 'Outstanding & Overdue' },
          { key: 'payments', label: 'Payment History' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key as any)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === tab.key
                ? 'bg-[#EFF6FF] dark:bg-blue-950 text-[#2563EB]'
                : 'text-[#6B7280] hover:text-[#111827] dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <Card className="p-6">
          <SkeletonRows rows={5} cols={4} />
        </Card>
      ) : (
        <>
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <Card className="p-6">
                <h2 className="font-display text-base font-bold text-[#172554] dark:text-white mb-4">
                  Monthly Cash Collected vs. Expenses
                </h2>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#6B7280' }} />
                      <YAxis tick={{ fontSize: 12, fill: '#6B7280' }} />
                      <Tooltip />
                      <Bar dataKey="Collected" fill="#16A34A" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Expenses" fill="#DC2626" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="overflow-hidden">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] dark:border-slate-800 bg-[#F5F7FB] dark:bg-slate-800/50 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                      <th className="px-5 py-3">Month</th>
                      <th className="px-5 py-3 text-right">Invoiced</th>
                      <th className="px-5 py-3 text-right">Collected</th>
                      <th className="px-5 py-3 text-right">Expenses</th>
                      <th className="px-5 py-3 text-right">Net Cashflow</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-800">
                    {(report?.monthlyOverview || []).map((r: any) => (
                      <tr key={r.month}>
                        <td className="px-5 py-3 font-mono font-medium">{r.month}</td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums">{fmt(r.invoicedMinor)}</td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums text-[#16A34A]">{fmt(r.collectedMinor)}</td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums text-[#DC2626]">{fmt(r.expensesMinor)}</td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums font-semibold">{fmt(r.netOperatingMinor)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            </div>
          )}

          {activeTab === 'customers' && (
            <Card className="overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E5E7EB] dark:border-slate-800 bg-[#F5F7FB] dark:bg-slate-800/50 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3 text-right">Invoices</th>
                    <th className="px-5 py-3 text-right">Invoiced</th>
                    <th className="px-5 py-3 text-right">Collected</th>
                    <th className="px-5 py-3 text-right">Outstanding</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-800">
                  {(report?.customerRevenue || []).map((c: any) => (
                    <tr key={c.customerId}>
                      <td className="px-5 py-3">
                        <p className="font-semibold text-[#172554] dark:text-slate-100">{c.customerName}</p>
                        {c.company && <p className="text-xs text-[#6B7280]">{c.company}</p>}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums">{c.invoiceCount}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums">{fmt(c.invoicedMinor)}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-[#16A34A]">{fmt(c.collectedMinor)}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-[#D97706]">{fmt(c.outstandingMinor)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          {activeTab === 'expenses' && (
            <Card className="overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E5E7EB] dark:border-slate-800 bg-[#F5F7FB] dark:bg-slate-800/50 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3 text-right">Entries</th>
                    <th className="px-5 py-3 text-right">Total Spend</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-800">
                  {(report?.expensesByCategory || []).map((e: any) => (
                    <tr key={e.category}>
                      <td className="px-5 py-3 font-medium">{e.category}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums">{e.count}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums font-semibold text-[#DC2626]">
                        {fmt(e.totalMinor)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          {activeTab === 'receivables' && (
            <Card className="overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E5E7EB] dark:border-slate-800 bg-[#F5F7FB] dark:bg-slate-800/50 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    <th className="px-5 py-3">Invoice</th>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Due Date</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Balance Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-800">
                  {(report?.outstandingInvoices || []).map((i: any) => (
                    <tr key={i.id}>
                      <td className="px-5 py-3 font-mono font-semibold text-[#172554] dark:text-blue-300">{i.invoiceNumber}</td>
                      <td className="px-5 py-3">{i.customerName}</td>
                      <td className="px-5 py-3 font-mono text-xs">{i.dueDate}</td>
                      <td className="px-5 py-3 text-xs capitalize font-semibold">
                        <span className={i.paymentStatus === 'overdue' ? 'text-[#DC2626]' : 'text-[#D97706]'}>
                          {i.paymentStatus}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums font-semibold">
                        {fmt(i.balanceMinor)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          {activeTab === 'payments' && (
            <Card className="overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E5E7EB] dark:border-slate-800 bg-[#F5F7FB] dark:bg-slate-800/50 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Invoice</th>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Method</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-800">
                  {(report?.paymentHistory || []).map((p: any) => (
                    <tr key={p.id}>
                      <td className="px-5 py-3 font-mono text-xs">{p.paidAt}</td>
                      <td className="px-5 py-3 font-mono font-semibold">{p.invoiceNumber}</td>
                      <td className="px-5 py-3">{p.customerName}</td>
                      <td className="px-5 py-3 text-xs uppercase">{p.method.replace('_', ' ')}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums font-semibold text-[#16A34A]">
                        {fmt(p.amountMinor)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
