import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Sparkles, UserPlus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiRequest } from '../services/api';
import {
  computeInvoiceTotals,
  derivePaymentStatus,
  formatMoney,
  fromMinorUnits,
  toMinorUnits,
  type DiscountType,
} from '../../shared/invoiceMath';
import { InvoicePreviewDocument } from '../components/InvoicePreviewDocument';
import {
  Button,
  Card,
  Field,
  Modal,
  inputClassName,
  selectClassName,
  textareaClassName,
} from '../components/ui/Primitives';

interface EditableLine {
  productId: string;
  name: string;
  description: string;
  sku: string;
  unit: string;
  quantity: string;
  unitPriceMajor: string;
  discountType: DiscountType;
  discountValue: string;
  taxRate: string;
}

export default function InvoiceEditorPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { business, refreshAuth } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const isEditing = Boolean(id);
  const currency = business?.currency || 'INR';
  const locale = business?.locale || 'en-IN';
  const defaultTaxRate = business?.taxSettings?.defaultTaxRate ?? 18;

  const todayStr = new Date().toISOString().slice(0, 10);
  const plus15Str = new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10);

  const [customers, setCustomers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [aiBusyIdx, setAiBusyIdx] = useState<number | null>(null);

  const [existingInvoiceNumber, setExistingInvoiceNumber] = useState('');
  const [customerId, setCustomerId] = useState(searchParams.get('customerId') || '');
  const [issueDate, setIssueDate] = useState(todayStr);
  const [dueDate, setDueDate] = useState(plus15Str);
  const [paymentTerms, setPaymentTerms] = useState(business?.defaultPaymentTerms || 'Net 15');
  const [invoiceDiscountType, setInvoiceDiscountType] = useState<DiscountType>('percentage');
  const [invoiceDiscountValue, setInvoiceDiscountValue] = useState('0');
  const [notes, setNotes] = useState(business?.defaultNotes || '');
  const [paymentInstructions, setPaymentInstructions] = useState('');
  const [terms, setTerms] = useState(business?.defaultTerms || '');
  const [lines, setLines] = useState<EditableLine[]>([
    {
      productId: '',
      name: '',
      description: '',
      sku: '',
      unit: 'unit',
      quantity: '1',
      unitPriceMajor: '0',
      discountType: 'percentage',
      discountValue: '0',
      taxRate: String(defaultTaxRate),
    },
  ]);

  // Quick-create customer modal
  const [custModalOpen, setCustModalOpen] = useState(false);
  const [quickCust, setQuickCust] = useState({ name: '', company: '', email: '', phone: '' });

  useEffect(() => {
    async function load() {
      try {
        const [cRes, pRes] = await Promise.all([
          apiRequest<{ items: any[] }>('/customers?limit=100&active=true'),
          apiRequest<{ items: any[] }>('/products?limit=100&active=true'),
        ]);
        setCustomers(cRes.items);
        setProducts(pRes.items);

        if (id) {
          const invRes = await apiRequest<{ invoice: any }>(`/invoices/${id}`);
          const inv = invRes.invoice;
          if (inv.status !== 'draft') {
            notify('Only draft invoices can be edited.', 'warning');
            navigate(`/invoices/${id}`);
            return;
          }
          setExistingInvoiceNumber(inv.invoiceNumber);
          setCustomerId(inv.customerId);
          setIssueDate(inv.issueDate);
          setDueDate(inv.dueDate);
          setPaymentTerms(inv.paymentTerms);
          setInvoiceDiscountType(inv.invoiceDiscountType || 'percentage');
          setInvoiceDiscountValue(
            String(
              inv.invoiceDiscountType === 'fixed'
                ? fromMinorUnits(inv.invoiceDiscountValue, inv.currency)
                : inv.invoiceDiscountValue || 0
            )
          );
          setNotes(inv.notes || '');
          setPaymentInstructions(inv.paymentInstructions || '');
          setTerms(inv.terms || '');
          setLines(
            inv.items.map((it: any) => ({
              productId: it.productId || '',
              name: it.name,
              description: it.description || '',
              sku: it.sku || '',
              unit: it.unit || 'unit',
              quantity: String(it.quantity ?? 1),
              unitPriceMajor: String(fromMinorUnits(it.unitPriceMinor, inv.currency)),
              discountType: it.discountType || 'percentage',
              discountValue: String(
                it.discountType === 'fixed'
                  ? fromMinorUnits(it.discountValue, inv.currency)
                  : it.discountValue || 0
              ),
              taxRate: String(it.taxRate ?? 0),
            }))
          );
        } else if (!searchParams.get('customerId') && cRes.items.length > 0) {
          setCustomerId(cRes.items[0].id);
        }
      } catch (err: any) {
        notify(err.message || 'Failed to load editor data', 'error');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id, navigate, notify, searchParams]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId) || null,
    [customers, customerId]
  );

  const normalizedItems = useMemo(
    () =>
      lines.map((l) => ({
        productId: l.productId || null,
        name: l.name,
        description: l.description,
        sku: l.sku,
        unit: l.unit || 'unit',
        quantity: Number(l.quantity) || 0,
        unitPriceMinor: toMinorUnits(Number(l.unitPriceMajor) || 0, currency),
        discountType: l.discountType,
        discountValue:
          l.discountType === 'fixed'
            ? toMinorUnits(Number(l.discountValue) || 0, currency)
            : Number(l.discountValue) || 0,
        taxRate: Number(l.taxRate) || 0,
      })),
    [lines, currency]
  );

  const computedTotals = useMemo(
    () =>
      computeInvoiceTotals({
        items: normalizedItems,
        invoiceDiscountType,
        invoiceDiscountValue:
          invoiceDiscountType === 'fixed'
            ? toMinorUnits(Number(invoiceDiscountValue) || 0, currency)
            : Number(invoiceDiscountValue) || 0,
        paidMinor: 0,
      }),
    [normalizedItems, invoiceDiscountType, invoiceDiscountValue, currency]
  );

  const previewInvoiceNumber =
    existingInvoiceNumber ||
    `${business?.invoicePrefix || 'INV-'}${business?.nextInvoiceNumber || 1001}`;

  const previewData = {
    invoiceNumber: previewInvoiceNumber,
    status: 'draft' as const,
    paymentStatus: derivePaymentStatus({
      status: 'draft',
      totalMinor: computedTotals.totalMinor,
      paidMinor: 0,
      dueDate,
    }),
    issueDate,
    dueDate,
    paymentTerms,
    currency,
    locale,
    businessSnapshot: {
      businessName: business?.businessName || 'Your Business',
      logo: business?.logo,
      email: business?.email,
      phone: business?.phone,
      website: business?.website,
      address: business?.address,
      taxSettings: business?.taxSettings,
    },
    customerSnapshot: selectedCustomer || { name: 'Select a customer' },
    items: computedTotals.items,
    subtotalMinor: computedTotals.subtotalMinor,
    discountMinor: computedTotals.discountMinor,
    taxTotalMinor: computedTotals.taxTotalMinor,
    totalMinor: computedTotals.totalMinor,
    paidMinor: 0,
    balanceMinor: computedTotals.balanceMinor,
    notes,
    paymentInstructions,
    terms,
  };

  const handleSelectProduct = (idx: number, prodId: string) => {
    const prod = products.find((p) => p.id === prodId);
    setLines((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        if (!prod) return { ...row, productId: '' };
        return {
          ...row,
          productId: prod.id,
          name: prod.name,
          description: prod.description || '',
          sku: prod.sku || '',
          unit: prod.unit || 'unit',
          unitPriceMajor: String(fromMinorUnits(prod.priceMinor, currency)),
          taxRate: String(prod.taxRate ?? 0),
        };
      })
    );
  };

  const updateLine = (idx: number, patch: Partial<EditableLine>) => {
    setLines((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const addLine = () => {
    setLines((prev) => [
      ...prev,
      {
        productId: '',
        name: '',
        description: '',
        sku: '',
        unit: 'unit',
        quantity: '1',
        unitPriceMajor: '0',
        discountType: 'percentage',
        discountValue: '0',
        taxRate: String(defaultTaxRate),
      },
    ]);
  };

  const removeLine = (idx: number) => {
    if (lines.length === 1) return;
    setLines((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleGenerateAiDesc = async (idx: number) => {
    const line = lines[idx];
    if (!line.name.trim()) {
      notify('Enter an item name first so AI can draft its description.', 'warning');
      return;
    }
    setAiBusyIdx(idx);
    try {
      const res = await apiRequest<{ text: string }>('/ai/invoice-description', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'invoice',
          itemName: line.name,
          context: line.description || `${line.quantity} ${line.unit}`,
        }),
      });
      updateLine(idx, { description: res.text });
      notify('AI description inserted', 'success');
    } catch (err: any) {
      notify(err.message || 'AI description unavailable', 'error');
    } finally {
      setAiBusyIdx(null);
    }
  };

  const handleQuickCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ customer: any }>('/customers', {
        method: 'POST',
        body: JSON.stringify(quickCust),
      });
      setCustomers((prev) => [res.customer, ...prev]);
      setCustomerId(res.customer.id);
      setQuickCust({ name: '', company: '', email: '', phone: '' });
      setCustModalOpen(false);
      notify('Customer added and selected', 'success');
    } catch (err: any) {
      notify(err.message || 'Failed to add customer', 'error');
    }
  };

  const handleSubmit = async (issueImmediately: boolean) => {
    if (!customerId) {
      notify('Please select a customer.', 'warning');
      return;
    }
    if (normalizedItems.some((it) => !it.name.trim() || it.quantity <= 0)) {
      notify('Every line item requires a name and positive quantity.', 'warning');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        customerId,
        issueDate,
        dueDate,
        paymentTerms,
        invoiceDiscountType,
        invoiceDiscountValue:
          invoiceDiscountType === 'fixed'
            ? toMinorUnits(Number(invoiceDiscountValue) || 0, currency)
            : Number(invoiceDiscountValue) || 0,
        items: normalizedItems,
        notes,
        paymentInstructions,
        terms,
        issueImmediately,
      };

      let savedId = id;
      if (isEditing && id) {
        await apiRequest(`/invoices/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        if (issueImmediately) {
          await apiRequest(`/invoices/${id}/issue`, { method: 'POST', body: '{}' });
        }
      } else {
        const res = await apiRequest<{ invoice: any }>('/invoices', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        savedId = res.invoice.id;
        await refreshAuth();
      }
      notify(issueImmediately ? 'Invoice issued!' : 'Invoice draft saved!', 'success');
      navigate(`/invoices/${savedId}`);
    } catch (err: any) {
      notify(err.message || 'Failed to save invoice', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Card className="p-8 text-center text-sm text-[#6B7280]">Loading invoice editor...</Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => navigate('/invoices')}>
            <ArrowLeft className="h-4 w-4" />
            Invoices
          </Button>
          <div>
            <h1 className="font-display text-xl font-bold text-[#172554] dark:text-white">
              {isEditing ? `Edit Draft ${existingInvoiceNumber}` : 'New Invoice'}
            </h1>
            <p className="text-xs text-[#6B7280]">
              Split-screen editor · Live preview updates automatically
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" onClick={() => handleSubmit(false)} disabled={saving}>
            Save Draft
          </Button>
          <Button onClick={() => handleSubmit(true)} disabled={saving}>
            {saving ? 'Processing...' : 'Save & Issue Invoice'}
          </Button>
        </div>
      </div>

      {/* Split-Screen Editor: Form Left (7 cols) + Live Preview Right (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Section A & B: Business & Customer */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] dark:border-slate-800 pb-3">
              <div>
                <p className="text-xs font-semibold text-[#172554] dark:text-slate-100">
                  From: {business?.businessName}
                </p>
                <p className="text-[11px] text-[#6B7280]">
                  {business?.email} · {business?.currency}
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setCustModalOpen(true)}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Quick Customer
              </Button>
            </div>

            <Field label="Bill To Customer" htmlFor="inv-customer" required>
              <select
                id="inv-customer"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className={selectClassName}
              >
                <option value="">Select a customer...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.company ? `(${c.company})` : ''}
                  </option>
                ))}
              </select>
            </Field>

            {/* Section C: Invoice Details */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <Field label="Issue Date" htmlFor="inv-issue-date" required>
                <input
                  id="inv-issue-date"
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className={inputClassName}
                />
              </Field>
              <Field label="Due Date" htmlFor="inv-due-date" required>
                <input
                  id="inv-due-date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className={inputClassName}
                />
              </Field>
              <Field label="Payment Terms" htmlFor="inv-terms">
                <select
                  id="inv-terms"
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value)}
                  className={selectClassName}
                >
                  <option>Due on Receipt</option>
                  <option>Net 7</option>
                  <option>Net 15</option>
                  <option>Net 20</option>
                  <option>Net 30</option>
                  <option>Net 45</option>
                </select>
              </Field>
            </div>
          </Card>

          {/* Section D: Line Items */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-[#172554] dark:text-white">
                Line Items
              </h2>
              <Button type="button" variant="secondary" size="sm" onClick={addLine}>
                <Plus className="h-3.5 w-3.5" />
                Add Item
              </Button>
            </div>

            <div className="space-y-4">
              {lines.map((line, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[#E5E7EB] dark:border-slate-800 bg-[#F5F7FB]/60 dark:bg-slate-950/60 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <select
                      aria-label={`Select catalog item for row ${idx + 1}`}
                      value={line.productId}
                      onChange={(e) => handleSelectProduct(idx, e.target.value)}
                      className={`${selectClassName} h-9 text-xs`}
                    >
                      <option value="">Custom line item or choose from catalog...</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({formatMoney(p.priceMinor, currency, locale)})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => removeLine(idx)}
                      disabled={lines.length === 1}
                      aria-label={`Remove line item ${idx + 1}`}
                      className="rounded-lg p-2 text-[#6B7280] hover:bg-red-50 hover:text-[#DC2626] disabled:opacity-30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field label="Item Name" required>
                      <input
                        value={line.name}
                        onChange={(e) => updateLine(idx, { name: e.target.value })}
                        placeholder="Service or product name"
                        className={inputClassName}
                      />
                    </Field>
                    <div className="grid grid-cols-3 gap-2">
                      <Field label="Qty">
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          value={line.quantity}
                          onChange={(e) => updateLine(idx, { quantity: e.target.value })}
                          className={inputClassName}
                        />
                      </Field>
                      <Field label={`Price (${currency})`}>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={line.unitPriceMajor}
                          onChange={(e) => updateLine(idx, { unitPriceMajor: e.target.value })}
                          className={inputClassName}
                        />
                      </Field>
                      <Field label="Tax %">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={line.taxRate}
                          onChange={(e) => updateLine(idx, { taxRate: e.target.value })}
                          className={inputClassName}
                        />
                      </Field>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-[#172554] dark:text-slate-200">
                        Description
                      </label>
                      <button
                        type="button"
                        onClick={() => handleGenerateAiDesc(idx)}
                        disabled={aiBusyIdx === idx}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline disabled:opacity-50"
                      >
                        <Sparkles className="h-3 w-3" />
                        {aiBusyIdx === idx ? 'Generating...' : 'AI Draft Description'}
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={line.description}
                      onChange={(e) => updateLine(idx, { description: e.target.value })}
                      placeholder="Scope of work or deliverables"
                      className={textareaClassName}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-[#6B7280]">Line Discount:</span>
                      <select
                        aria-label={`Discount type row ${idx + 1}`}
                        value={line.discountType}
                        onChange={(e) =>
                          updateLine(idx, { discountType: e.target.value as DiscountType })
                        }
                        className="h-8 rounded-md border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs"
                      >
                        <option value="percentage">%</option>
                        <option value="fixed">{currency}</option>
                      </select>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        aria-label={`Discount value row ${idx + 1}`}
                        value={line.discountValue}
                        onChange={(e) => updateLine(idx, { discountValue: e.target.value })}
                        className="h-8 w-20 rounded-md border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs font-mono"
                      />
                    </div>
                    <div className="font-mono tabular-nums font-semibold text-[#172554] dark:text-slate-100">
                      Line Total:{' '}
                      {formatMoney(computedTotals.items[idx]?.lineTotalMinor || 0, currency, locale)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Section E & F: Discount & Additional Info */}
          <Card className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Invoice-Level Discount">
                <div className="flex gap-2">
                  <select
                    value={invoiceDiscountType}
                    onChange={(e) => setInvoiceDiscountType(e.target.value as DiscountType)}
                    className={`${selectClassName} w-28`}
                  >
                    <option value="percentage">% Off</option>
                    <option value="fixed">{currency} Off</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={invoiceDiscountValue}
                    onChange={(e) => setInvoiceDiscountValue(e.target.value)}
                    className={inputClassName}
                  />
                </div>
              </Field>
              <Field label="Payment Instructions">
                <input
                  value={paymentInstructions}
                  onChange={(e) => setPaymentInstructions(e.target.value)}
                  placeholder="UPI ID, Bank account, or NEFT/ACH routing"
                  className={inputClassName}
                />
              </Field>
            </div>
            <Field label="Customer Notes">
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={textareaClassName}
              />
            </Field>
            <Field label="Terms & Conditions">
              <textarea
                rows={2}
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
                className={textareaClassName}
              />
            </Field>
          </Card>
        </div>

        {/* Live Sticky Preview Column (5 cols) */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-[#172554] dark:text-slate-200">
              Live Invoice Preview
            </span>
            <span className="text-xs font-mono tabular-nums text-[#6B7280]">
              Total: {formatMoney(computedTotals.totalMinor, currency, locale)}
            </span>
          </div>
          <InvoicePreviewDocument invoice={previewData} />
        </div>
      </div>

      {/* Quick Create Customer Modal */}
      <Modal
        open={custModalOpen}
        onClose={() => setCustModalOpen(false)}
        title="Quick Add Customer"
      >
        <form onSubmit={handleQuickCreateCustomer} className="space-y-4">
          <Field label="Customer Name" required>
            <input
              required
              value={quickCust.name}
              onChange={(e) => setQuickCust({ ...quickCust, name: e.target.value })}
              className={inputClassName}
            />
          </Field>
          <Field label="Company Name">
            <input
              value={quickCust.company}
              onChange={(e) => setQuickCust({ ...quickCust, company: e.target.value })}
              className={inputClassName}
            />
          </Field>
          <Field label="Email" required>
            <input
              type="email"
              required
              value={quickCust.email}
              onChange={(e) => setQuickCust({ ...quickCust, email: e.target.value })}
              className={inputClassName}
            />
          </Field>
          <Field label="Phone">
            <input
              value={quickCust.phone}
              onChange={(e) => setQuickCust({ ...quickCust, phone: e.target.value })}
              className={inputClassName}
            />
          </Field>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setCustModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add & Select</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
