import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, FileText, Eye, Download, Pencil } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiRequest, downloadInvoicePdf } from '../services/api';
import { formatMoney } from '../../shared/invoiceMath';
import {
  Button,
  Card,
  EmptyState,
  InvoiceStatusBadge,
  SkeletonRows,
  inputClassName,
} from '../components/ui/Primitives';

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'draft', label: 'Draft' },
  { key: 'issued', label: 'Issued' },
  { key: 'paid', label: 'Paid' },
  { key: 'partial', label: 'Partial' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'cancelled', label: 'Cancelled' },
];

export default function InvoicesListPage() {
  const { business } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const locale = business?.locale || 'en-IN';

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ status, page: String(page), limit: '20' });
      if (search.trim()) qs.set('search', search.trim());
      const res = await apiRequest<any>(`/invoices?${qs.toString()}`);
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err: any) {
      notify(err.message || 'Failed to load invoices', 'error');
    } finally {
      setLoading(false);
    }
  }, [status, page, search, notify]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const handleDownload = async (inv: any) => {
    try {
      await downloadInvoicePdf(inv.id, inv.invoiceNumber);
    } catch (err: any) {
      notify(err.message || 'PDF download failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#172554] dark:text-white">
            Invoices
          </h1>
          <p className="mt-1 text-sm text-[#6B7280] dark:text-slate-400">
            Create, issue, share, and track payment statuses across {total} invoices
          </p>
        </div>
        <Button onClick={() => navigate('/invoices/new')}>
          <Plus className="h-4 w-4" />
          Create Invoice
        </Button>
      </div>

      {/* Filter Tabs + Search */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#F5F7FB] dark:bg-slate-800/70 w-fit">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setPage(1);
                setStatus(tab.key);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                status === tab.key
                  ? 'bg-white dark:bg-slate-900 text-[#172554] dark:text-white shadow-xs'
                  : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search invoice number or customer..."
            aria-label="Search invoices"
            className={`${inputClassName} pl-9`}
          />
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <SkeletonRows rows={6} cols={8} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No invoices match your filter"
            description="Create a new invoice using the split-screen editor to bill your customers."
            actionLabel="Create Invoice"
            onAction={() => navigate('/invoices/new')}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E7EB] dark:border-slate-800 bg-[#F5F7FB] dark:bg-slate-800/50 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  <th className="px-4 py-3">Invoice #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Issue Date</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Balance</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-800 text-sm">
                {items.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => navigate(`/invoices/${inv.id}`)}
                        className="font-mono font-semibold text-[#172554] dark:text-blue-300 hover:underline"
                      >
                        {inv.invoiceNumber}
                      </button>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-[#111827] dark:text-slate-100">
                        {inv.customerSnapshot?.name}
                      </p>
                      {inv.customerSnapshot?.company && (
                        <p className="text-xs text-[#6B7280]">{inv.customerSnapshot.company}</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#6B7280]">{inv.issueDate}</td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#6B7280]">{inv.dueDate}</td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums font-semibold">
                      {formatMoney(inv.totalMinor, inv.currency, locale)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#16A34A]">
                      {formatMoney(inv.paidMinor, inv.currency, locale)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums font-semibold">
                      {formatMoney(inv.balanceMinor, inv.currency, locale)}
                    </td>
                    <td className="px-4 py-3.5">
                      <InvoiceStatusBadge status={inv.status} paymentStatus={inv.paymentStatus} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => navigate(`/invoices/${inv.id}`)}
                          aria-label={`View ${inv.invoiceNumber}`}
                          className="rounded-md p-1.5 text-[#6B7280] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#172554]"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {inv.status === 'draft' && (
                          <button
                            type="button"
                            onClick={() => navigate(`/invoices/${inv.id}/edit`)}
                            aria-label={`Edit ${inv.invoiceNumber}`}
                            className="rounded-md p-1.5 text-[#6B7280] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#2563EB]"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDownload(inv)}
                          aria-label={`Download PDF ${inv.invoiceNumber}`}
                          className="rounded-md p-1.5 text-[#6B7280] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#2563EB]"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#E5E7EB] dark:border-slate-800 px-5 py-3 text-xs text-[#6B7280]">
            <span>Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
