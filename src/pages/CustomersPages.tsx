import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Plus, Search, Users, Pencil, Archive, ArrowLeft, Eye } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiRequest } from '../services/api';
import { formatMoney } from '../../shared/invoiceMath';
import {
  Button,
  Card,
  ConfirmModal,
  EmptyState,
  Field,
  InvoiceStatusBadge,
  Modal,
  SkeletonRows,
  inputClassName,
  selectClassName,
  textareaClassName,
} from '../components/ui/Primitives';

const emptyCustomerForm = {
  name: '',
  company: '',
  email: '',
  phone: '',
  taxNumber: '',
  street: '',
  city: '',
  state: '',
  postalCode: '',
  country: '',
  notes: '',
};

export function CustomersListPage() {
  const { business } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const [activeFilter, setActiveFilter] = useState('true');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(searchParams.get('new') === '1');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyCustomerForm);
  const [saving, setSaving] = useState(false);

  const [archiveTarget, setArchiveTarget] = useState<any>(null);
  const [archiving, setArchiving] = useState(false);

  const currency = business?.currency || 'INR';
  const locale = business?.locale || 'en-IN';

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '15',
        sort,
        active: activeFilter,
      });
      if (search.trim()) qs.set('search', search.trim());
      const res = await apiRequest<any>(`/customers?${qs.toString()}`);
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err: any) {
      notify(err.message || 'Failed to load customers', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, sort, activeFilter, search, notify]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyCustomerForm);
    setModalOpen(true);
  };

  const openEdit = (c: any) => {
    setEditingId(c.id);
    setForm({
      name: c.name || '',
      company: c.company || '',
      email: c.email || '',
      phone: c.phone || '',
      taxNumber: c.taxNumber || '',
      street: c.address?.street || '',
      city: c.address?.city || '',
      state: c.address?.state || '',
      postalCode: c.address?.postalCode || '',
      country: c.address?.country || '',
      notes: c.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        company: form.company,
        email: form.email,
        phone: form.phone,
        taxNumber: form.taxNumber,
        address: {
          street: form.street,
          city: form.city,
          state: form.state,
          postalCode: form.postalCode,
          country: form.country,
        },
        notes: form.notes,
      };
      if (editingId) {
        await apiRequest(`/customers/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        notify('Customer updated', 'success');
      } else {
        await apiRequest('/customers', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notify('Customer added', 'success');
      }
      setModalOpen(false);
      if (searchParams.get('new')) setSearchParams({});
      loadCustomers();
    } catch (err: any) {
      notify(err.message || 'Unable to save customer', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      await apiRequest(`/customers/${archiveTarget.id}`, { method: 'DELETE' });
      notify('Customer archived', 'success');
      setArchiveTarget(null);
      loadCustomers();
    } catch (err: any) {
      notify(err.message || 'Failed to archive customer', 'error');
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#172554] dark:text-white">
            Customers
          </h1>
          <p className="mt-1 text-sm text-[#6B7280] dark:text-slate-400">
            Manage billing contacts, tax IDs, and outstanding customer receivables ({total})
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Customer
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by name, company, email, or phone..."
            aria-label="Search customers"
            className={`${inputClassName} pl-9`}
          />
        </div>
        <select
          aria-label="Filter customer status"
          value={activeFilter}
          onChange={(e) => {
            setPage(1);
            setActiveFilter(e.target.value);
          }}
          className={`${selectClassName} sm:w-40`}
        >
          <option value="true">Active</option>
          <option value="false">Archived</option>
          <option value="all">All Customers</option>
        </select>
        <select
          aria-label="Sort customers"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className={`${selectClassName} sm:w-40`}
        >
          <option value="newest">Newest First</option>
          <option value="name">Name (A–Z)</option>
          <option value="oldest">Oldest First</option>
        </select>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <SkeletonRows rows={5} cols={6} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No customers found"
            description="Add your first customer to start issuing invoices and tracking payments."
            actionLabel="Add Customer"
            onAction={openCreate}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E7EB] dark:border-slate-800 bg-[#F5F7FB] dark:bg-slate-800/50 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Contact</th>
                  <th className="px-5 py-3 text-right">Total Invoiced</th>
                  <th className="px-5 py-3 text-right">Outstanding</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-800 text-sm">
                {items.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => navigate(`/customers/${c.id}`)}
                        className="text-left font-semibold text-[#172554] dark:text-blue-300 hover:underline"
                      >
                        {c.name}
                      </button>
                      {c.company && (
                        <p className="text-xs text-[#6B7280] dark:text-slate-400">{c.company}</p>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#4B5563] dark:text-slate-300">
                      <p>{c.email}</p>
                      {c.phone && <p className="text-[#6B7280]">{c.phone}</p>}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums font-medium">
                      {formatMoney(c.totalInvoicedMinor || 0, currency, locale)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums font-semibold text-[#D97706]">
                      {formatMoney(c.outstandingMinor || 0, currency, locale)}
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <span className={c.isActive ? 'font-medium text-[#16A34A]' : 'text-[#6B7280]'}>
                        {c.isActive ? 'Active' : 'Archived'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => navigate(`/customers/${c.id}`)}
                          aria-label={`View ${c.name}`}
                          className="rounded-md p-1.5 text-[#6B7280] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#172554]"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          aria-label={`Edit ${c.name}`}
                          className="rounded-md p-1.5 text-[#6B7280] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#2563EB]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        {c.isActive && (
                          <button
                            type="button"
                            onClick={() => setArchiveTarget(c)}
                            aria-label={`Archive ${c.name}`}
                            className="rounded-md p-1.5 text-[#6B7280] hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-[#DC2626]"
                          >
                            <Archive className="h-4 w-4" />
                          </button>
                        )}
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

      {/* Add/Edit Customer Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Customer' : 'Add Customer'}
        subtitle="Store contact and billing details for invoices"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Customer Name" htmlFor="cust-name" required>
              <input
                id="cust-name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={inputClassName}
              />
            </Field>
            <Field label="Company Name" htmlFor="cust-company">
              <input
                id="cust-company"
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                className={inputClassName}
              />
            </Field>
            <Field label="Email Address" htmlFor="cust-email" required>
              <input
                id="cust-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={inputClassName}
              />
            </Field>
            <Field label="Phone" htmlFor="cust-phone">
              <input
                id="cust-phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={inputClassName}
              />
            </Field>
            <Field label="Tax Registration Number" htmlFor="cust-tax">
              <input
                id="cust-tax"
                value={form.taxNumber}
                onChange={(e) => setForm({ ...form, taxNumber: e.target.value })}
                className={inputClassName}
              />
            </Field>
            <Field label="Country" htmlFor="cust-country">
              <input
                id="cust-country"
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                className={inputClassName}
              />
            </Field>
          </div>
          <Field label="Street Address" htmlFor="cust-street">
            <input
              id="cust-street"
              value={form.street}
              onChange={(e) => setForm({ ...form, street: e.target.value })}
              className={inputClassName}
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="City" htmlFor="cust-city">
              <input
                id="cust-city"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className={inputClassName}
              />
            </Field>
            <Field label="State" htmlFor="cust-state">
              <input
                id="cust-state"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className={inputClassName}
              />
            </Field>
            <Field label="Postal Code" htmlFor="cust-postal">
              <input
                id="cust-postal"
                value={form.postalCode}
                onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                className={inputClassName}
              />
            </Field>
          </div>
          <Field label="Notes" htmlFor="cust-notes">
            <textarea
              id="cust-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className={textareaClassName}
            />
          </Field>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Customer'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchive}
        title="Archive Customer"
        message={`Archive ${archiveTarget?.name}? Existing historical invoices for this customer will remain intact.`}
        confirmLabel="Archive Customer"
        loading={archiving}
      />
    </div>
  );
}

export function CustomerDetailPage() {
  const { id } = useParams();
  const { business } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    apiRequest(`/customers/${id}`)
      .then((res) => setData(res))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [id]);

  const currency = business?.currency || 'INR';
  const locale = business?.locale || 'en-IN';
  const fmt = (m: number) => formatMoney(m || 0, currency, locale);

  if (loading) {
    return (
      <Card className="p-6">
        <SkeletonRows rows={4} cols={3} />
      </Card>
    );
  }

  if (!data?.customer) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-[#6B7280]">Customer record not found.</p>
        <Button className="mt-4" variant="outline" onClick={() => navigate('/customers')}>
          Back to Customers
        </Button>
      </Card>
    );
  }

  const { customer, invoices, payments } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => navigate('/customers')}>
            <ArrowLeft className="h-4 w-4" />
            Customers
          </Button>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#172554] dark:text-white">
              {customer.name}
            </h1>
            <p className="text-xs text-[#6B7280]">
              {customer.company ? `${customer.company} · ` : ''}{customer.email}
            </p>
          </div>
        </div>
        <Button onClick={() => navigate(`/invoices/new?customerId=${customer.id}`)}>
          <Plus className="h-4 w-4" />
          New Invoice for {customer.name}
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5">
          <p className="text-xs text-[#6B7280]">Total Invoiced</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-[#172554] dark:text-white">
            {fmt(customer.totalInvoicedMinor)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#6B7280]">Total Paid</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-[#16A34A]">
            {fmt(customer.totalPaidMinor)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#6B7280]">Outstanding Balance</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-[#D97706]">
            {fmt(customer.outstandingMinor)}
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5 space-y-3 text-xs">
          <h2 className="font-display text-sm font-bold text-[#172554] dark:text-white">
            Customer Profile
          </h2>
          <div>
            <p className="text-[#6B7280]">Phone</p>
            <p className="font-medium">{customer.phone || '—'}</p>
          </div>
          <div>
            <p className="text-[#6B7280]">Tax ID</p>
            <p className="font-mono">{customer.taxNumber || '—'}</p>
          </div>
          <div>
            <p className="text-[#6B7280]">Billing Address</p>
            <p className="leading-relaxed">
              {[
                customer.address?.street,
                customer.address?.city,
                customer.address?.state,
                customer.address?.postalCode,
                customer.address?.country,
              ]
                .filter(Boolean)
                .join(', ') || '—'}
            </p>
          </div>
          {customer.notes && (
            <div>
              <p className="text-[#6B7280]">Notes</p>
              <p>{customer.notes}</p>
            </div>
          )}
        </Card>

        <Card className="lg:col-span-2 overflow-hidden">
          <div className="border-b border-[#E5E7EB] dark:border-slate-800 px-5 py-4">
            <h2 className="font-display text-sm font-bold text-[#172554] dark:text-white">
              Invoice & Payment History
            </h2>
          </div>
          <div className="divide-y divide-[#E5E7EB] dark:divide-slate-800">
            {invoices.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-[#6B7280]">No invoices for this customer yet.</p>
            ) : (
              invoices.map((inv: any) => (
                <button
                  key={inv.id}
                  type="button"
                  onClick={() => navigate(`/invoices/${inv.id}`)}
                  className="flex w-full items-center justify-between px-5 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
                >
                  <div>
                    <p className="font-mono text-sm font-semibold text-[#172554] dark:text-blue-300">
                      {inv.invoiceNumber}
                    </p>
                    <p className="text-xs text-[#6B7280]">
                      Issued {inv.issueDate} · Due {inv.dueDate}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <InvoiceStatusBadge status={inv.status} paymentStatus={inv.paymentStatus} />
                    <span className="font-mono tabular-nums text-sm font-semibold">
                      {fmt(inv.totalMinor)}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
          {payments.length > 0 && (
            <div className="border-t border-[#E5E7EB] dark:border-slate-800 bg-[#F5F7FB] dark:bg-slate-800/30 px-5 py-3">
              <p className="text-xs font-semibold text-[#172554] dark:text-slate-200 mb-2">
                Recorded Payments ({payments.length})
              </p>
              <div className="space-y-1.5">
                {payments.map((p: any) => (
                  <div key={p.id} className="flex items-center justify-between text-xs">
                    <span className="text-[#6B7280]">
                      {p.paidAt} · {p.invoiceNumber} · {p.method.replace('_', ' ').toUpperCase()}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-[#16A34A]">
                      +{fmt(p.amountMinor)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
