import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Package, Pencil, Archive } from 'lucide-react';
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

export default function ProductsPage() {
  const { business } = useAuth();
  const { notify } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const currency = business?.currency || 'INR';
  const locale = business?.locale || 'en-IN';

  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(searchParams.get('new') === '1');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<any>(null);

  const [form, setForm] = useState({
    name: '',
    sku: '',
    description: '',
    type: 'service' as 'product' | 'service',
    unit: 'unit',
    priceMajor: '',
    taxRate: String(business?.taxSettings?.defaultTaxRate ?? 18),
  });

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '15',
      });
      if (typeFilter !== 'all') qs.set('type', typeFilter);
      if (search.trim()) qs.set('search', search.trim());
      const res = await apiRequest<any>(`/products?${qs.toString()}`);
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err: any) {
      notify(err.message || 'Failed to load products', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, typeFilter, search, notify]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      name: '',
      sku: '',
      description: '',
      type: 'service',
      unit: 'unit',
      priceMajor: '',
      taxRate: String(business?.taxSettings?.defaultTaxRate ?? 18),
    });
    setModalOpen(true);
  };

  const openEdit = (p: any) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      sku: p.sku || '',
      description: p.description || '',
      type: p.type,
      unit: p.unit || 'unit',
      priceMajor: String(fromMinorUnits(p.priceMinor, currency)),
      taxRate: String(p.taxRate),
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        sku: form.sku,
        description: form.description,
        type: form.type,
        unit: form.unit || 'unit',
        priceMinor: toMinorUnits(Number(form.priceMajor || 0), currency),
        taxRate: Number(form.taxRate || 0),
      };
      if (editingId) {
        await apiRequest(`/products/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        notify('Product/service updated', 'success');
      } else {
        await apiRequest('/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notify('Product/service added', 'success');
      }
      setModalOpen(false);
      if (searchParams.get('new')) setSearchParams({});
      loadProducts();
    } catch (err: any) {
      notify(err.message || 'Unable to save item', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    try {
      await apiRequest(`/products/${archiveTarget.id}`, { method: 'DELETE' });
      notify('Item archived', 'success');
      setArchiveTarget(null);
      loadProducts();
    } catch (err: any) {
      notify(err.message || 'Archive failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#172554] dark:text-white">
            Products & Services
          </h1>
          <p className="mt-1 text-sm text-[#6B7280] dark:text-slate-400">
            Reusable catalog items stored in exact {currency} minor units ({total})
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Product / Service
        </Button>
      </div>

      <Card className="p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by item name, SKU, or description..."
            aria-label="Search products and services"
            className={`${inputClassName} pl-9`}
          />
        </div>
        <select
          aria-label="Filter item type"
          value={typeFilter}
          onChange={(e) => {
            setPage(1);
            setTypeFilter(e.target.value);
          }}
          className={`${selectClassName} sm:w-44`}
        >
          <option value="all">All Types</option>
          <option value="service">Services</option>
          <option value="product">Products</option>
        </select>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <SkeletonRows rows={5} cols={6} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No products or services yet"
            description="Create catalog items to auto-fill pricing, units, and tax rates inside invoices."
            actionLabel="Add Item"
            onAction={openCreate}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E7EB] dark:border-slate-800 bg-[#F5F7FB] dark:bg-slate-800/50 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  <th className="px-5 py-3">Item</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">SKU</th>
                  <th className="px-5 py-3 text-right">Unit Price</th>
                  <th className="px-5 py-3 text-right">Tax Rate</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-800 text-sm">
                {items.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[#172554] dark:text-slate-100">{p.name}</p>
                      {p.description && (
                        <p className="max-w-md truncate text-xs text-[#6B7280]">{p.description}</p>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs capitalize text-[#4B5563] dark:text-slate-300">
                      {p.type} · {p.unit}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#6B7280]">{p.sku || '—'}</td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums font-semibold">
                      {formatMoney(p.priceMinor, currency, locale)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums text-xs">
                      {p.taxRate}%
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          aria-label={`Edit ${p.name}`}
                          className="rounded-md p-1.5 text-[#6B7280] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#2563EB]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setArchiveTarget(p)}
                          aria-label={`Archive ${p.name}`}
                          className="rounded-md p-1.5 text-[#6B7280] hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-[#DC2626]"
                        >
                          <Archive className="h-4 w-4" />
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Product / Service' : 'Add Product / Service'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Field label="Name" htmlFor="prod-name" required>
            <input
              id="prod-name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputClassName}
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Type" htmlFor="prod-type">
              <select
                id="prod-type"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as any })}
                className={selectClassName}
              >
                <option value="service">Service</option>
                <option value="product">Product</option>
              </select>
            </Field>
            <Field label="SKU" htmlFor="prod-sku">
              <input
                id="prod-sku"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className={inputClassName}
              />
            </Field>
            <Field label={`Price (${currency})`} htmlFor="prod-price" required>
              <input
                id="prod-price"
                type="number"
                min="0"
                step="any"
                required
                value={form.priceMajor}
                onChange={(e) => setForm({ ...form, priceMajor: e.target.value })}
                className={inputClassName}
              />
            </Field>
            <Field label="Tax Rate (%)" htmlFor="prod-tax">
              <input
                id="prod-tax"
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={form.taxRate}
                onChange={(e) => setForm({ ...form, taxRate: e.target.value })}
                className={inputClassName}
              />
            </Field>
          </div>
          <Field label="Unit (e.g. hour, unit, project)" htmlFor="prod-unit">
            <input
              id="prod-unit"
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
              className={inputClassName}
            />
          </Field>
          <Field label="Description" htmlFor="prod-desc">
            <textarea
              id="prod-desc"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={textareaClassName}
            />
          </Field>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Item'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchive}
        title="Archive Item"
        message={`Archive "${archiveTarget?.name}"? Existing invoices using this item will not be affected.`}
        confirmLabel="Archive"
      />
    </div>
  );
}
