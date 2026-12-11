import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CreditCard, Plus, Receipt } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiRequest } from '../services/api';
import { formatMoney, fromMinorUnits, toMinorUnits } from '../../shared/invoiceMath';
import {
  Button,
  Card,
  EmptyState,
  Field,
  Modal,
  SkeletonRows,
  inputClassName,
  selectClassName,
  textareaClassName,
} from '../components/ui/Primitives';

export default function PaymentsPage() {
  const { business } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [payments, setPayments] = useState<any[]>([]);
  const [totalAmountMinor, setTotalAmountMinor] = useState(0);
  const [openInvoices, setOpenInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [amountMajor, setAmountMajor] = useState('');
  const [method, setMethod] = useState('bank_transfer');
  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 10));
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const [receiptPayment, setReceiptPayment] = useState<any>(null);

  const currency = business?.currency || 'INR';
  const locale = business?.locale || 'en-IN';
  const fmt = (m: number) => formatMoney(m || 0, currency, locale);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [payRes, invRes] = await Promise.all([
        apiRequest<{ items: any[]; totalAmountMinor?: number }>('/payments?limit=100'),
        apiRequest<{ items: any[] }>('/invoices?status=issued&limit=100'),
      ]);
      setPayments(payRes.items);
      setTotalAmountMinor(Number(payRes.totalAmountMinor || 0));
      const unpaid = invRes.items.filter((i) => i.balanceMinor > 0);
      setOpenInvoices(unpaid);
      if (unpaid.length > 0 && !selectedInvoiceId) {
        setSelectedInvoiceId(unpaid[0].id);
        setAmountMajor(String(fromMinorUnits(unpaid[0].balanceMinor, unpaid[0].currency)));
      }
    } catch (err: any) {
      notify(err.message || 'Failed to load payments', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify, selectedInvoiceId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleInvoiceChange = (invId: string) => {
    setSelectedInvoiceId(invId);
    const inv = openInvoices.find((i) => i.id === invId);
    if (inv) {
      setAmountMajor(String(fromMinorUnits(inv.balanceMinor, inv.currency)));
    }
  };

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoiceId) return;
    setSaving(true);
    try {
      const inv = openInvoices.find((i) => i.id === selectedInvoiceId);
      const invCurrency = inv?.currency || currency;
      await apiRequest(`/invoices/${selectedInvoiceId}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          amountMinor: toMinorUnits(Number(amountMajor), invCurrency),
          method,
          paidAt,
          reference,
          notes,
          idempotencyKey: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        }),
      });
      notify('Payment recorded successfully', 'success');
      setModalOpen(false);
      setReference('');
      setNotes('');
      loadData();
    } catch (err: any) {
      notify(err.message || 'Payment failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const selectedInvoice = openInvoices.find((i) => i.id === selectedInvoiceId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#172554] dark:text-white">
            Payments
          </h1>
          <p className="mt-1 text-sm text-[#6B7280] dark:text-slate-400">
            Total collected: <span className="font-mono font-semibold text-[#16A34A]">{fmt(totalAmountMinor)}</span> · {payments.length} transactions
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)} disabled={openInvoices.length === 0}>
          <Plus className="h-4 w-4" />
          Record Payment
        </Button>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <SkeletonRows rows={5} cols={6} />
        ) : payments.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title="No payments recorded yet"
            description="Log cash, UPI, card, or bank transfer settlements against your issued invoices."
            actionLabel={openInvoices.length > 0 ? 'Record Payment' : undefined}
            onAction={() => setModalOpen(true)}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E7EB] dark:border-slate-800 bg-[#F5F7FB] dark:bg-slate-800/50 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Invoice</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Method</th>
                  <th className="px-5 py-3">Reference</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-800 text-sm">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5 font-mono text-xs text-[#6B7280]">{p.paidAt}</td>
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => navigate(`/invoices/${p.invoiceId}`)}
                        className="font-mono font-semibold text-[#172554] dark:text-blue-300 hover:underline"
                      >
                        {p.invoiceNumber}
                      </button>
                    </td>
                    <td className="px-5 py-3.5">{p.customerName}</td>
                    <td className="px-5 py-3.5 text-xs uppercase text-[#4B5563] dark:text-slate-300">
                      {p.method.replace('_', ' ')}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#6B7280]">
                      {p.reference || '—'}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums font-semibold text-[#16A34A]">
                      +{formatMoney(p.amountMinor, p.currency, locale)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button size="sm" variant="ghost" onClick={() => setReceiptPayment(p)}>
                        <Receipt className="h-3.5 w-3.5" />
                        Receipt
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Record Payment Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Customer Payment"
      >
        <form onSubmit={handleRecord} className="space-y-4">
          <Field label="Select Issued Invoice" required>
            <select
              value={selectedInvoiceId}
              onChange={(e) => handleInvoiceChange(e.target.value)}
              className={selectClassName}
            >
              {openInvoices.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.invoiceNumber} · {inv.customerSnapshot?.name} (Balance:{' '}
                  {formatMoney(inv.balanceMinor, inv.currency, locale)})
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label={`Amount (${selectedInvoice?.currency || currency})`} required>
              <input
                type="number"
                min="0.01"
                step="any"
                required
                value={amountMajor}
                onChange={(e) => setAmountMajor(e.target.value)}
                className={inputClassName}
              />
            </Field>
            <Field label="Method">
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className={selectClassName}
              >
                <option value="bank_transfer">Bank Transfer</option>
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="online">Online</option>
                <option value="other">Other</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Payment Date" required>
              <input
                type="date"
                required
                value={paidAt}
                onChange={(e) => setPaidAt(e.target.value)}
                className={inputClassName}
              />
            </Field>
            <Field label="Reference Number">
              <input
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="UTR / Txn ID"
                className={inputClassName}
              />
            </Field>
          </div>
          <Field label="Notes">
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={textareaClassName}
            />
          </Field>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Recording...' : 'Save Payment'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Payment Receipt Modal */}
      <Modal
        open={Boolean(receiptPayment)}
        onClose={() => setReceiptPayment(null)}
        title="Payment Receipt"
      >
        {receiptPayment && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-[#E5E7EB] dark:border-slate-800 bg-[#F5F7FB] dark:bg-slate-950 p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Receipt ID</span>
                <span className="font-mono font-semibold">{receiptPayment.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Invoice</span>
                <span className="font-mono font-semibold">{receiptPayment.invoiceNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Customer</span>
                <span className="font-medium">{receiptPayment.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Payment Date</span>
                <span className="font-mono">{receiptPayment.paidAt}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Method</span>
                <span className="uppercase">{receiptPayment.method.replace('_', ' ')}</span>
              </div>
              <div className="flex justify-between border-t border-[#E5E7EB] dark:border-slate-800 pt-2">
                <span className="font-semibold text-[#172554] dark:text-white">Amount Received</span>
                <span className="font-mono font-bold text-[#16A34A]">
                  {formatMoney(receiptPayment.amountMinor, receiptPayment.currency, locale)}
                </span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => window.print()}>
                Print Receipt
              </Button>
              <Button onClick={() => setReceiptPayment(null)}>Done</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
