import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Receipt, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiRequest } from '../services/api';
import { formatMoney, fromMinorUnits, toMinorUnits } from '../../shared/invoiceMath';
import {
  Button,
  Card,
  ConfirmModal,
  EmptyState,
  Field,
  Modal,
  SkeletonRows,
  inputClassName,
  selectClassName,
  textareaClassName,
} from '../components/ui/Primitives';

const EXPENSE_CATEGORIES = [
  'Rent',
  'Salary',
  'Electricity',
  'Internet',
  'Transport',
  'Marketing',
  'Software',
  'Equipment',
  'Office supplies',
  'Other',
];

export default function ExpensesPage() {
  const { business } = useAuth();
  const { notify } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const currency = business?.currency || 'INR';
  const locale = business?.locale || 'en-IN';
  const fmt = (m: number) => formatMoney(m || 0, currency, locale);

  const [items, setItems] = useState<any[]>([]);
  const [totalAmountMinor, setTotalAmountMinor] = useState(0);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(searchParams.get('new') === '1');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const [form, setForm] = useState({
    title: '',
    category: 'Software',
    amountMajor: '',
    expenseDate: new Date().toISOString().slice(0, 10),
    vendor: '',
    notes: '',
    receiptUrl: '',
  });

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ limit: '50', category });
      if (search.trim()) qs.set('search', search.trim());
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);
      const res = await apiRequest<any>(`/expenses?${qs.toString()}`);
      setItems(res.items);
      setTotalAmountMinor(res.totalAmountMinor || 0);
    } catch (err: any) {
      notify(err.message || 'Failed to load expenses', 'error');
    } finally {
      setLoading(false);
    }
  }, [category, search, startDate, endDate, notify]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      title: '',
      category: 'Software',
      amountMajor: '',
      expenseDate: new Date().toISOString().slice(0, 10),
      vendor: '',
      notes: '',
      receiptUrl: '',
    });
    setModalOpen(true);
  };

  const openEdit = (e: any) => {
    setEditingId(e.id);
    setForm({
      title: e.title,
      category: e.category,
      amountMajor: String(fromMinorUnits(e.amountMinor, currency)),
      expenseDate: e.expenseDate,
      vendor: e.vendor || '',
      notes: e.notes || '',
      receiptUrl: e.receiptUrl || '',
    });
    setModalOpen(true);
  };

  const handleReceiptUpload = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    if (file.size > 200 * 1024) {
      notify('Receipt image must be under 200 KB', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((f) => ({ ...f, receiptUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title: form.title,
        category: form.category,
        amountMinor: toMinorUnits(Number(form.amountMajor || 0), currency),
        expenseDate: form.expenseDate,
        vendor: form.vendor,
        notes: form.notes,
        receiptUrl: form.receiptUrl,
      };
      if (editingId) {
        await apiRequest(`/expenses/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        notify('Expense updated', 'success');
      } else {
        await apiRequest('/expenses', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notify('Expense recorded', 'success');
      }
      setModalOpen(false);
      if (searchParams.get('new')) setSearchParams({});
      loadExpenses();
    } catch (err: any) {
      notify(err.message || 'Unable to save expense', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/expenses/${deleteTarget.id}`, { method: 'DELETE' });
      notify('Expense deleted', 'info');
      setDeleteTarget(null);
      loadExpenses();
    } catch (err: any) {
      notify(err.message || 'Delete failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#172554] dark:text-white">
            Expenses
          </h1>
          <p className="mt-1 text-sm text-[#6B7280] dark:text-slate-400">
            Filtered total: <span className="font-mono font-semibold text-[#DC2626]">{fmt(totalAmountMinor)}</span> · {items.length} entries
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Expense
        </Button>
      </div>

      <Card className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title or vendor..."
            aria-label="Search expenses"
            className={`${inputClassName} pl-9`}
          />
        </div>
        <select
          aria-label="Filter expense category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className={selectClassName}
        >
          <option value="all">All Categories</option>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          type="date"
          aria-label="Filter from date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className={inputClassName}
        />
        <input
          type="date"
          aria-label="Filter to date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className={inputClassName}
        />
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <SkeletonRows rows={5} cols={6} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No expenses recorded"
            description="Track operating costs like Rent, Software, Internet, and Marketing to monitor net cashflow."
            actionLabel="Add Expense"
            onAction={openCreate}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E7EB] dark:border-slate-800 bg-[#F5F7FB] dark:bg-slate-800/50 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Title</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Vendor</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-800 text-sm">
                {items.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5 font-mono text-xs text-[#6B7280]">{e.expenseDate}</td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[#172554] dark:text-slate-100">{e.title}</p>
                      {e.notes && <p className="max-w-xs truncate text-xs text-[#6B7280]">{e.notes}</p>}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#4B5563] dark:text-slate-300">
                      {e.category}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#6B7280]">{e.vendor || '—'}</td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums font-semibold text-[#DC2626]">
                      {formatMoney(e.amountMinor, e.currency, locale)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(e)}
                          aria-label={`Edit ${e.title}`}
                          className="rounded-md p-1.5 text-[#6B7280] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#2563EB]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(e)}
                          aria-label={`Delete ${e.title}`}
                          className="rounded-md p-1.5 text-[#6B7280] hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Expense' : 'Record Expense'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Field label="Expense Title" htmlFor="exp-title" required>
            <input
              id="exp-title"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className={inputClassName}
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Category" htmlFor="exp-cat">
              <select
                id="exp-cat"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className={selectClassName}
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={`Amount (${currency})`} htmlFor="exp-amt" required>
              <input
                id="exp-amt"
                type="number"
                min="0.01"
                step="any"
                required
                value={form.amountMajor}
                onChange={(e) => setForm({ ...form, amountMajor: e.target.value })}
                className={inputClassName}
              />
            </Field>
            <Field label="Date" htmlFor="exp-date" required>
              <input
                id="exp-date"
                type="date"
                required
                value={form.expenseDate}
                onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
                className={inputClassName}
              />
            </Field>
            <Field label="Vendor" htmlFor="exp-vendor">
              <input
                id="exp-vendor"
                value={form.vendor}
                onChange={(e) => setForm({ ...form, vendor: e.target.value })}
                className={inputClassName}
              />
            </Field>
          </div>
          <Field label="Notes" htmlFor="exp-notes">
            <textarea
              id="exp-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className={textareaClassName}
            />
          </Field>
          <Field label="Receipt Image (Optional, max 200 KB)">
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleReceiptUpload}
              className="block w-full text-xs text-[#6B7280]"
            />
            {form.receiptUrl && (
              <img src={form.receiptUrl} alt="Expense receipt" className="mt-2 h-20 rounded border border-[#E5E7EB]" />
            )}
          </Field>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Expense'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Expense"
        message={`Permanently remove "${deleteTarget?.title}"? This action cannot be undone.`}
        confirmLabel="Delete Expense"
      />
    </div>
  );
}
