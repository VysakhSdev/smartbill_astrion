import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  Printer,
  Share2,
  Send,
  CreditCard,
  XCircle,
  Pencil,
  Sparkles,
} from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import { apiRequest, downloadInvoicePdf } from '../services/api';
import { formatMoney, fromMinorUnits, toMinorUnits } from '../../shared/invoiceMath';
import { InvoicePreviewDocument } from '../components/InvoicePreviewDocument';
import {
  Button,
  Card,
  ConfirmModal,
  Field,
  Modal,
  SkeletonRows,
  inputClassName,
  selectClassName,
  textareaClassName,
} from '../components/ui/Primitives';

export default function InvoiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { notify } = useToast();

  const [invoice, setInvoice] = useState<any>(null);
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payAmountMajor, setPayAmountMajor] = useState('');
  const [payMethod, setPayMethod] = useState('bank_transfer');
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [payIdempotencyKey, setPayIdempotencyKey] = useState('');
  const [recordingPay, setRecordingPay] = useState(false);

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [reminderTone, setReminderTone] = useState<'polite' | 'firm' | 'urgent'>('polite');
  const [reminderText, setReminderText] = useState('');
  const [reminderLoading, setReminderLoading] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ invoice: any; payments: any[] }>(`/invoices/${id}`);
      setInvoice(res.invoice);
      setPayments(res.payments);
    } catch (err: any) {
      notify(err.message || 'Invoice not found', 'error');
    } finally {
      setLoading(false);
    }
  }, [id, notify]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleIssue = async () => {
    if (!invoice) return;
    try {
      const res = await apiRequest<{ invoice: any }>(`/invoices/${invoice.id}/issue`, {
        method: 'POST',
        body: '{}',
      });
      setInvoice(res.invoice);
      notify('Invoice issued successfully', 'success');
    } catch (err: any) {
      notify(err.message || 'Failed to issue invoice', 'error');
    }
  };

  const handleCancel = async () => {
    if (!invoice) return;
    setCancelling(true);
    try {
      const res = await apiRequest<{ invoice: any }>(`/invoices/${invoice.id}/cancel`, {
        method: 'POST',
        body: '{}',
      });
      setInvoice(res.invoice);
      setCancelModalOpen(false);
      notify('Invoice cancelled', 'info');
    } catch (err: any) {
      notify(err.message || 'Cannot cancel invoice', 'error');
    } finally {
      setCancelling(false);
    }
  };

  const openPaymentModal = () => {
    if (!invoice) return;
    setPayAmountMajor(String(fromMinorUnits(invoice.balanceMinor, invoice.currency)));
    setPayIdempotencyKey(`pay_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
    setPayModalOpen(true);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoice) return;
    setRecordingPay(true);
    try {
      const res = await apiRequest<{ payment: any; invoice: any }>(
        `/invoices/${invoice.id}/payments`,
        {
          method: 'POST',
          body: JSON.stringify({
            amountMinor: toMinorUnits(Number(payAmountMajor), invoice.currency),
            method: payMethod,
            paidAt: payDate,
            reference: payRef,
            notes: payNotes,
            idempotencyKey: payIdempotencyKey,
          }),
        }
      );
      setInvoice(res.invoice);
      setPayments((prev) => [res.payment, ...prev]);
      setPayModalOpen(false);
      setPayRef('');
      setPayNotes('');
      notify('Payment recorded and balance updated', 'success');
    } catch (err: any) {
      notify(err.message || 'Failed to record payment', 'error');
    } finally {
      setRecordingPay(false);
    }
  };

  const handleCopyShareLink = async () => {
    if (!invoice) return;
    const shareUrl = `${window.location.origin}/shared/invoice/${invoice.shareToken}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      notify('Shareable invoice link copied to clipboard', 'success', shareUrl);
    } catch {
      notify('Share link ready', 'info', shareUrl);
    }
  };

  const handleGenerateReminder = async () => {
    if (!invoice) return;
    setReminderLoading(true);
    try {
      const res = await apiRequest<{ text: string }>('/ai/payment-reminder', {
        method: 'POST',
        body: JSON.stringify({ invoiceId: invoice.id, tone: reminderTone }),
      });
      setReminderText(res.text);
    } catch (err: any) {
      notify(err.message || 'Failed to draft reminder', 'error');
    } finally {
      setReminderLoading(false);
    }
  };

  if (loading) {
    return (
      <Card className="p-6">
        <SkeletonRows rows={6} cols={4} />
      </Card>
    );
  }

  if (!invoice) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-[#6B7280]">Invoice not found.</p>
        <Button className="mt-4" variant="outline" onClick={() => navigate('/invoices')}>
          Back to Invoices
        </Button>
      </Card>
    );
  }

  const locale = invoice.businessSnapshot?.locale || 'en-IN';

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between no-print">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => navigate('/invoices')}>
            <ArrowLeft className="h-4 w-4" />
            Invoices
          </Button>
          <div>
            <h1 className="font-display text-xl font-bold text-[#172554] dark:text-white">
              {invoice.invoiceNumber}
            </h1>
            <p className="text-xs text-[#6B7280]">
              {invoice.customerSnapshot?.name} · Balance:{' '}
              <span className="font-mono font-semibold text-[#172554] dark:text-slate-200">
                {formatMoney(invoice.balanceMinor, invoice.currency, locale)}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {invoice.status === 'draft' && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/invoices/${invoice.id}/edit`)}
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Draft
              </Button>
              <Button size="sm" onClick={handleIssue}>
                <Send className="h-3.5 w-3.5" />
                Issue Invoice
              </Button>
            </>
          )}

          {invoice.status === 'issued' && invoice.balanceMinor > 0 && (
            <>
              <Button size="sm" onClick={openPaymentModal}>
                <CreditCard className="h-3.5 w-3.5" />
                Record Payment
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setReminderText('');
                  setReminderModalOpen(true);
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                AI Reminder
              </Button>
            </>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => downloadInvoicePdf(invoice.id, invoice.invoiceNumber)}
          >
            <Download className="h-3.5 w-3.5" />
            Download PDF
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            Print
          </Button>
          <Button variant="outline" size="sm" onClick={handleCopyShareLink}>
            <Share2 className="h-3.5 w-3.5" />
            Share Link
          </Button>

          {invoice.status !== 'cancelled' && invoice.paidMinor === 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="text-[#DC2626]"
              onClick={() => setCancelModalOpen(true)}
            >
              <XCircle className="h-3.5 w-3.5" />
              Cancel
            </Button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          <InvoicePreviewDocument invoice={invoice} />
        </div>

        {/* Payment Ledger Sidebar */}
        <div className="lg:col-span-4 space-y-4 no-print">
          <Card className="p-5">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] dark:border-slate-800 pb-3">
              <h2 className="font-display text-sm font-bold text-[#172554] dark:text-white">
                Payment History
              </h2>
              <span className="text-xs text-[#6B7280]">{payments.length} recorded</span>
            </div>

            {payments.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#6B7280]">
                No payments recorded for this invoice yet.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[#E5E7EB] dark:divide-slate-800">
                {payments.map((p) => (
                  <div key={p.id} className="py-3 flex items-start justify-between text-xs">
                    <div>
                      <p className="font-semibold text-[#111827] dark:text-slate-100 uppercase">
                        {p.method.replace('_', ' ')}
                      </p>
                      <p className="text-[#6B7280]">
                        {p.paidAt} {p.reference ? `· Ref: ${p.reference}` : ''}
                      </p>
                      {p.notes && <p className="mt-0.5 text-[#6B7280]">{p.notes}</p>}
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-[#16A34A]">
                      +{formatMoney(p.amountMinor, p.currency, locale)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5 text-xs space-y-2">
            <p className="font-semibold text-[#172554] dark:text-slate-100">Public Share Link</p>
            <p className="text-[#6B7280]">
              Send this token-secured link to your client for view-only access and PDF download.
            </p>
            <code className="block truncate rounded-lg bg-[#F5F7FB] dark:bg-slate-950 p-2 font-mono text-[11px] text-[#2563EB]">
              {`${window.location.origin}/shared/invoice/${invoice.shareToken}`}
            </code>
          </Card>
        </div>
      </div>

      {/* Record Payment Modal */}
      <Modal
        open={payModalOpen}
        onClose={() => setPayModalOpen(false)}
        title={`Record Payment · ${invoice.invoiceNumber}`}
        subtitle={`Remaining balance: ${formatMoney(invoice.balanceMinor, invoice.currency, locale)}`}
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <Field label={`Amount (${invoice.currency})`} htmlFor="pay-amt" required>
            <input
              id="pay-amt"
              type="number"
              min="0.01"
              step="any"
              required
              value={payAmountMajor}
              onChange={(e) => setPayAmountMajor(e.target.value)}
              className={inputClassName}
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Payment Method" htmlFor="pay-method">
              <select
                id="pay-method"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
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
            <Field label="Payment Date" htmlFor="pay-date" required>
              <input
                id="pay-date"
                type="date"
                required
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className={inputClassName}
              />
            </Field>
          </div>
          <Field label="Reference / Transaction ID" htmlFor="pay-ref">
            <input
              id="pay-ref"
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              placeholder="UTR / Check / Auth code"
              className={inputClassName}
            />
          </Field>
          <Field label="Notes" htmlFor="pay-notes">
            <textarea
              id="pay-notes"
              rows={2}
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              className={textareaClassName}
            />
          </Field>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setPayModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={recordingPay}>
              {recordingPay ? 'Recording...' : 'Confirm Payment'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* AI Payment Reminder Modal */}
      <Modal
        open={reminderModalOpen}
        onClose={() => setReminderModalOpen(false)}
        title="AI Payment Reminder Assistant"
        subtitle="Draft a tailored follow-up using only verified invoice details"
        maxWidth="max-w-xl"
      >
        <div className="space-y-4">
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <Field label="Reminder Tone">
                <select
                  value={reminderTone}
                  onChange={(e) => setReminderTone(e.target.value as any)}
                  className={selectClassName}
                >
                  <option value="polite">Polite & Friendly</option>
                  <option value="firm">Firm & Direct</option>
                  <option value="urgent">Urgent Overdue Notice</option>
                </select>
              </Field>
            </div>
            <Button onClick={handleGenerateReminder} disabled={reminderLoading}>
              <Sparkles className="h-4 w-4" />
              {reminderLoading ? 'Drafting...' : 'Draft Reminder'}
            </Button>
          </div>

          {reminderText && (
            <div className="space-y-2">
              <textarea
                rows={8}
                value={reminderText}
                onChange={(e) => setReminderText(e.target.value)}
                className={textareaClassName}
              />
              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(reminderText);
                    notify('Reminder copied to clipboard', 'success');
                  }}
                >
                  Copy Email Draft
                </Button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmModal
        open={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        onConfirm={handleCancel}
        title="Cancel Invoice"
        message={`Cancel ${invoice.invoiceNumber}? Cancelled invoices remain in your ledger for numbering continuity and cannot be re-issued.`}
        confirmLabel="Cancel Invoice"
        loading={cancelling}
      />
    </div>
  );
}
