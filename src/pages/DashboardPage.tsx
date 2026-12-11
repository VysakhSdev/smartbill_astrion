import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Users,
  Package,
  Receipt,
  FileText,
  ArrowUpRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../services/api';
import { formatMoney, fromMinorUnits } from '../../shared/invoiceMath';
import { Button, Card, InvoiceStatusBadge, inputClassName, selectClassName } from '../components/ui/Primitives';

const RANGE_OPTIONS = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'last_month', label: 'Last month' },
  { value: 'year', label: 'This year' },
  { value: 'custom', label: 'Custom range' },
];

export default function DashboardPage() {
  const { business } = useAuth();
  const navigate = useNavigate();

  const [range, setRange] = useState('year');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (range === 'custom' && (!startDate || !endDate)) return;
    setLoading(true);
    const params = new URLSearchParams({ range });
    if (range === 'custom') {
      params.set('startDate', startDate);
      params.set('endDate', endDate);
    }
    apiRequest(`/dashboard/summary?${params.toString()}`)
      .then((res) => setData(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [range, startDate, endDate]);

  const currency = business?.currency || 'INR';
  const locale = business?.locale || 'en-IN';
  const fmt = (minor: number) => formatMoney(minor || 0, currency, locale);

  const chartSeries = (data?.charts?.monthlySeries || []).map((m: any) => ({
    label: m.label,
    Invoiced: fromMinorUnits(m.invoicedMinor, currency),
    Collected: fromMinorUnits(m.collectedMinor, currency),
    Expenses: fromMinorUnits(m.expensesMinor, currency),
  }));

  return (
    <div className="space-y-6">
      {/* Header & Date Filter */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#172554] dark:text-white">
            Financial Overview
          </h1>
          <p className="mt-1 text-sm text-[#6B7280] dark:text-slate-400">
            {business?.businessName} · Billed revenue, cash collections, and open receivables
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
          <select
            aria-label="Dashboard date range"
            value={range}
            onChange={(e) => setRange(e.target.value)}
            className={`${selectClassName} w-auto min-w-[140px]`}
          >
            {RANGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {range === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                aria-label="Start date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={`${inputClassName} w-auto`}
              />
              <input
                type="date"
                aria-label="End date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className={`${inputClassName} w-auto`}
              />
            </div>
          )}

          <Button onClick={() => navigate('/invoices/new')}>
            <Plus className="h-4 w-4" />
            Create Invoice
          </Button>
        </div>
      </div>

      {/* Quick Actions Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Create Invoice', icon: FileText, to: '/invoices/new' },
          { label: 'Add Customer', icon: Users, to: '/customers?new=1' },
          { label: 'Add Product', icon: Package, to: '/products?new=1' },
          { label: 'Add Expense', icon: Receipt, to: '/expenses?new=1' },
        ].map((qa) => {
          const Icon = qa.icon;
          return (
            <button
              key={qa.label}
              type="button"
              onClick={() => navigate(qa.to)}
              className="flex items-center justify-between rounded-xl border border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-left text-sm font-medium text-[#172554] dark:text-slate-100 hover:border-[#2563EB] hover:bg-[#EFF6FF]/60 dark:hover:bg-slate-800 transition-colors"
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="h-4 w-4 shrink-0 text-[#2563EB]" />
                <span className="truncate">{qa.label}</span>
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#6B7280]" />
            </button>
          );
        })}
      </div>

      {/* Top 4 Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {loading && !data ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="p-5">
              <div className="h-3.5 w-24 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="mt-3 h-8 w-36 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
            </Card>
          ))
        ) : (
          <>
            <Card className="p-5">
              <p className="text-xs font-medium text-[#6B7280] dark:text-slate-400">Total Invoiced</p>
              <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#172554] dark:text-white">
                {fmt(data?.kpis?.totalInvoicedMinor)}
              </p>
              <p className="mt-1.5 text-xs text-[#6B7280] dark:text-slate-400">
                {data?.kpis?.totalInvoices || 0} invoices in period
              </p>
            </Card>

            <Card className="p-5">
              <p className="text-xs font-medium text-[#6B7280] dark:text-slate-400">Amount Collected</p>
              <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#16A34A]">
                {fmt(data?.kpis?.amountCollectedMinor)}
              </p>
              <p className="mt-1.5 text-xs text-[#6B7280] dark:text-slate-400">
                Cash received · {data?.kpis?.paidInvoices || 0} paid
              </p>
            </Card>

            <Card className="p-5">
              <p className="text-xs font-medium text-[#6B7280] dark:text-slate-400">Outstanding Receivables</p>
              <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#D97706]">
                {fmt(data?.kpis?.outstandingMinor)}
              </p>
              <p className="mt-1.5 text-xs text-[#6B7280] dark:text-slate-400">
                {data?.kpis?.pendingInvoices || 0} pending invoices
              </p>
            </Card>

            <Card className="p-5">
              <p className="text-xs font-medium text-[#6B7280] dark:text-slate-400">Overdue Amount</p>
              <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#DC2626]">
                {fmt(data?.kpis?.overdueMinor)}
              </p>
              <p className="mt-1.5 text-xs text-[#6B7280] dark:text-slate-400">
                Expenses: {fmt(data?.kpis?.totalExpensesMinor)}
              </p>
            </Card>
          </>
        )}
      </div>

      {/* Secondary Operational Counts Strip */}
      <Card className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[#E5E7EB] dark:divide-slate-800">
        {[
          { label: 'Active Customers', value: data?.kpis?.totalCustomers ?? 0 },
          { label: 'Total Invoices', value: data?.kpis?.totalInvoices ?? 0 },
          { label: 'Paid Invoices', value: data?.kpis?.paidInvoices ?? 0 },
          { label: 'Pending Invoices', value: data?.kpis?.pendingInvoices ?? 0 },
        ].map((item) => (
          <div key={item.label} className="px-5 py-3.5 flex items-center justify-between">
            <span className="text-xs text-[#6B7280] dark:text-slate-400">{item.label}</span>
            <span className="font-mono tabular-nums text-base font-bold text-[#172554] dark:text-white">
              {item.value}
            </span>
          </div>
        ))}
      </Card>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#172554] dark:text-white">
                Revenue vs. Cash Collected & Expenses (6 Months)
              </h2>
              <p className="text-xs text-[#6B7280] dark:text-slate-400">
                Compares billed invoice totals, cash payments received, and operating expenses
              </p>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #E5E7EB',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="Invoiced" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Collected" fill="#16A34A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Expenses" fill="#D97706" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-4 p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-[#172554] dark:text-white">
              Invoice Status Distribution
            </h2>
            <p className="text-xs text-[#6B7280] dark:text-slate-400">
              Breakdown across current period invoices
            </p>
          </div>
          <div className="h-52 w-full">
            {(data?.charts?.statusDistribution || []).length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-[#6B7280]">
                No invoices in this period yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.charts.statusDistribution}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={3}
                  >
                    {data.charts.statusDistribution.map((entry: any) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="space-y-1.5 border-t border-[#E5E7EB] dark:border-slate-800 pt-3">
            {(data?.charts?.statusDistribution || []).map((s: any) => (
              <div key={s.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-[#4B5563] dark:text-slate-300">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
                  {s.name}
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#172554] dark:text-white">
                  {s.value}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Recent Activity Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] dark:border-slate-800 px-5 py-4">
            <h2 className="font-display text-sm font-bold text-[#172554] dark:text-white">
              Recent Invoices
            </h2>
            <button
              type="button"
              onClick={() => navigate('/invoices')}
              className="text-xs font-medium text-[#2563EB] hover:underline"
            >
              View all
            </button>
          </div>
          <div className="divide-y divide-[#E5E7EB] dark:divide-slate-800">
            {(data?.recentActivity?.invoices || []).length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-[#6B7280]">No invoices recorded yet.</p>
            ) : (
              data.recentActivity.invoices.map((inv: any) => (
                <button
                  key={inv.id}
                  type="button"
                  onClick={() => navigate(`/invoices/${inv.id}`)}
                  className="flex w-full items-center justify-between px-5 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#111827] dark:text-slate-100 truncate">
                      <span className="font-mono font-semibold text-[#172554] dark:text-blue-300">
                        {inv.invoiceNumber}
                      </span>{' '}
                      · {inv.customerName}
                    </p>
                    <p className="text-xs text-[#6B7280] dark:text-slate-400">
                      Issued {inv.issueDate} · Due {inv.dueDate}
                    </p>
                  </div>
                  <div className="ml-4 flex items-center gap-3 shrink-0">
                    <InvoiceStatusBadge status={inv.status} paymentStatus={inv.paymentStatus} />
                    <span className="font-mono tabular-nums text-sm font-semibold text-[#111827] dark:text-white">
                      {fmt(inv.totalMinor)}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] dark:border-slate-800 px-5 py-4">
            <h2 className="font-display text-sm font-bold text-[#172554] dark:text-white">
              Recent Payments & Expenses
            </h2>
            <button
              type="button"
              onClick={() => navigate('/payments')}
              className="text-xs font-medium text-[#2563EB] hover:underline"
            >
              View ledger
            </button>
          </div>
          <div className="divide-y divide-[#E5E7EB] dark:divide-slate-800">
            {(data?.recentActivity?.payments || []).slice(0, 3).map((p: any) => (
              <div key={p.id} className="flex items-center justify-between px-5 py-3">
                <div>
                  <p className="text-sm font-medium text-[#111827] dark:text-slate-100">
                    Payment · {p.invoiceNumber}
                  </p>
                  <p className="text-xs text-[#6B7280] dark:text-slate-400">
                    {p.customerName} · {p.method.replace('_', ' ').toUpperCase()} · {p.paidAt}
                  </p>
                </div>
                <span className="font-mono tabular-nums text-sm font-semibold text-[#16A34A]">
                  +{fmt(p.amountMinor)}
                </span>
              </div>
            ))}
            {(data?.recentActivity?.expenses || []).slice(0, 2).map((e: any) => (
              <div key={e.id} className="flex items-center justify-between px-5 py-3">
                <div>
                  <p className="text-sm font-medium text-[#111827] dark:text-slate-100">
                    Expense · {e.title}
                  </p>
                  <p className="text-xs text-[#6B7280] dark:text-slate-400">
                    {e.category} · {e.expenseDate}
                  </p>
                </div>
                <span className="font-mono tabular-nums text-sm font-semibold text-[#DC2626]">
                  -{fmt(e.amountMinor)}
                </span>
              </div>
            ))}
            {(data?.recentActivity?.payments || []).length === 0 &&
              (data?.recentActivity?.expenses || []).length === 0 && (
                <p className="px-5 py-8 text-center text-xs text-[#6B7280]">
                  No payments or expenses recorded yet.
                </p>
              )}
          </div>
        </Card>
      </div>
    </div>
  );
}
