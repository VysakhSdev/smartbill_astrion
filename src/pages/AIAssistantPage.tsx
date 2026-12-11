import React, { useEffect, useState } from 'react';
import { Sparkles, Send, Copy, FileText, Mail } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiRequest } from '../services/api';
import { formatMoney } from '../../shared/invoiceMath';
import { Button, Card, Field, inputClassName, selectClassName, textareaClassName } from '../components/ui/Primitives';

const QUICK_PROMPTS = [
  { label: 'Monthly Business Summary', focus: 'performance', prompt: 'Summarize my business performance this month and highlight receivables to follow up on.' },
  { label: 'Expense Breakdown Insight', focus: 'expenses', prompt: 'Summarize our operating expenses and point out the top spending categories.' },
  { label: 'Cashflow Health Check', focus: 'general', prompt: 'Explain our billed revenue versus collected cash and overdue exposure.' },
];

export default function AIAssistantPage() {
  const { business } = useAuth();
  const { notify } = useToast();

  const [usage, setUsage] = useState<{ used: number; limit: number | null; unlimited?: boolean; monthKey: string } | null>(null);
  const [prompt, setPrompt] = useState('Summarize my business performance this month.');
  const [focus, setFocus] = useState<'performance' | 'expenses' | 'communication' | 'general'>('performance');
  const [summaryOutput, setSummaryOutput] = useState('');
  const [summaryError, setSummaryError] = useState('');
  const [loadingSummary, setLoadingSummary] = useState(false);

  // Description Generator
  const [descMode, setDescMode] = useState<'invoice' | 'quotation'>('invoice');
  const [descItemName, setDescItemName] = useState('');
  const [descContext, setDescContext] = useState('');
  const [descOutput, setDescOutput] = useState('');
  const [loadingDesc, setLoadingDesc] = useState(false);

  // Payment Reminder Generator
  const [openInvoices, setOpenInvoices] = useState<any[]>([]);
  const [reminderInvId, setReminderInvId] = useState('');
  const [reminderTone, setReminderTone] = useState<'polite' | 'firm' | 'urgent'>('polite');
  const [reminderOutput, setReminderOutput] = useState('');
  const [loadingReminder, setLoadingReminder] = useState(false);

  useEffect(() => {
    apiRequest<{ usage: any }>('/ai/usage')
      .then((res) => setUsage(res.usage))
      .catch(() => {});
    apiRequest<{ items: any[] }>('/invoices?status=issued&limit=50')
      .then((res) => {
        const unpaid = res.items.filter((i) => i.balanceMinor > 0);
        setOpenInvoices(unpaid);
        if (unpaid.length > 0) setReminderInvId(unpaid[0].id);
      })
      .catch(() => {});
  }, []);

  const handleAskSummary = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!prompt.trim()) return;
    setLoadingSummary(true);
    setSummaryError('');
    try {
      const res = await apiRequest<{ text: string; usage: any }>('/ai/business-summary', {
        method: 'POST',
        body: JSON.stringify({ prompt, focus }),
      });
      setSummaryOutput(res.text);
      if (res.usage) setUsage(res.usage);
    } catch (err: any) {
      setSummaryError(err.message || 'AI request failed');
      notify(err.message || 'AI request failed', 'error');
    } finally {
      setLoadingSummary(false);
    }
  };

  const handleGenerateDesc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!descItemName.trim()) return;
    setLoadingDesc(true);
    try {
      const res = await apiRequest<{ text: string; usage: any }>('/ai/invoice-description', {
        method: 'POST',
        body: JSON.stringify({ mode: descMode, itemName: descItemName, context: descContext }),
      });
      setDescOutput(res.text);
      if (res.usage) setUsage(res.usage);
    } catch (err: any) {
      notify(err.message || 'Unable to generate description', 'error');
    } finally {
      setLoadingDesc(false);
    }
  };

  const handleGenerateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reminderInvId) return;
    setLoadingReminder(true);
    try {
      const res = await apiRequest<{ text: string; usage: any }>('/ai/payment-reminder', {
        method: 'POST',
        body: JSON.stringify({ invoiceId: reminderInvId, tone: reminderTone }),
      });
      setReminderOutput(res.text);
      if (res.usage) setUsage(res.usage);
    } catch (err: any) {
      notify(err.message || 'Unable to draft payment reminder', 'error');
    } finally {
      setLoadingReminder(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#172554] dark:text-white">
            SmartBill AI Assistant
          </h1>
          <p className="mt-1 text-sm text-[#6B7280] dark:text-slate-400">
            Powered by Gemini on the server · Strictly read-only over {business?.businessName} verified metrics
          </p>
        </div>
        {usage && (
          <div className="rounded-lg border border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs">
            <span className="font-semibold text-[#16A34A]">Free Unlimited</span> ·{' '}
            <span className="font-mono font-semibold text-[#172554] dark:text-white">
              {usage.used}
            </span>{' '}
            requests this month
          </div>
        )}
      </div>

      {/* Business Performance & Expense Analyst */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#2563EB]" />
          <h2 className="font-display text-base font-bold text-[#172554] dark:text-white">
            Business Performance & Expense Insights
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp.label}
              type="button"
              onClick={() => {
                setPrompt(qp.prompt);
                setFocus(qp.focus as any);
              }}
              className="rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-[#F5F7FB] dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-[#172554] dark:text-slate-200 hover:border-[#2563EB]"
            >
              {qp.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleAskSummary} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-3">
              <input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask about your monthly revenue, expenses, or overdue invoices..."
                aria-label="AI business prompt"
                className={inputClassName}
              />
            </div>
            <select
              aria-label="Analysis focus"
              value={focus}
              onChange={(e) => setFocus(e.target.value as any)}
              className={selectClassName}
            >
              <option value="performance">Performance</option>
              <option value="expenses">Expenses</option>
              <option value="communication">Communication</option>
              <option value="general">General</option>
            </select>
          </div>
          <Button type="submit" disabled={loadingSummary}>
            <Send className="h-4 w-4" />
            {loadingSummary ? 'Analyzing Verified Figures...' : 'Generate Business Summary'}
          </Button>
        </form>

        {summaryError && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40 px-4 py-3 text-xs text-[#D97706] dark:text-amber-300">
            {summaryError}
          </div>
        )}

        {summaryOutput && (
          <div className="rounded-xl border border-[#E5E7EB] dark:border-slate-800 bg-[#F5F7FB] dark:bg-slate-950 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#172554] dark:text-slate-200">
                AI Management Summary
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(summaryOutput);
                  notify('Summary copied', 'success');
                }}
                className="inline-flex items-center gap-1 text-xs text-[#2563EB] hover:underline"
              >
                <Copy className="h-3 w-3" />
                Copy
              </button>
            </div>
            <p className="text-sm leading-relaxed whitespace-pre-line text-[#111827] dark:text-slate-200">
              {summaryOutput}
            </p>
          </div>
        )}
      </Card>

      {/* Two Generators Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Invoice / Quotation Description Generator */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#2563EB]" />
            <h2 className="font-display text-base font-bold text-[#172554] dark:text-white">
              Invoice & Quotation Description Generator
            </h2>
          </div>

          <form onSubmit={handleGenerateDesc} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Document Mode">
                <select
                  value={descMode}
                  onChange={(e) => setDescMode(e.target.value as any)}
                  className={selectClassName}
                >
                  <option value="invoice">Invoice Line Item</option>
                  <option value="quotation">Quotation Scope</option>
                </select>
              </Field>
              <Field label="Service / Product Name" required>
                <input
                  required
                  value={descItemName}
                  onChange={(e) => setDescItemName(e.target.value)}
                  placeholder="e.g. Monthly SEO Retainer"
                  className={inputClassName}
                />
              </Field>
            </div>
            <Field label="Deliverables or Context">
              <input
                value={descContext}
                onChange={(e) => setDescContext(e.target.value)}
                placeholder="Technical audit, keyword strategy, monthly report"
                className={inputClassName}
              />
            </Field>
            <Button type="submit" variant="secondary" disabled={loadingDesc}>
              {loadingDesc ? 'Drafting...' : 'Generate Description'}
            </Button>
          </form>

          {descOutput && (
            <textarea
              rows={4}
              value={descOutput}
              onChange={(e) => setDescOutput(e.target.value)}
              className={textareaClassName}
            />
          )}
        </Card>

        {/* Payment Reminder Generator */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-[#2563EB]" />
            <h2 className="font-display text-base font-bold text-[#172554] dark:text-white">
              Customer Payment Reminder Assistant
            </h2>
          </div>

          <form onSubmit={handleGenerateReminder} className="space-y-3">
            <Field label="Open / Overdue Invoice">
              <select
                value={reminderInvId}
                onChange={(e) => setReminderInvId(e.target.value)}
                className={selectClassName}
              >
                {openInvoices.length === 0 ? (
                  <option value="">No open invoices available</option>
                ) : (
                  openInvoices.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.invoiceNumber} · {i.customerSnapshot?.name} ({formatMoney(i.balanceMinor, i.currency, business?.locale)})
                    </option>
                  ))
                )}
              </select>
            </Field>
            <Field label="Tone">
              <select
                value={reminderTone}
                onChange={(e) => setReminderTone(e.target.value as any)}
                className={selectClassName}
              >
                <option value="polite">Polite Reminder</option>
                <option value="firm">Firm Follow-up</option>
                <option value="urgent">Urgent Overdue Notice</option>
              </select>
            </Field>
            <Button type="submit" variant="secondary" disabled={loadingReminder || !reminderInvId}>
              {loadingReminder ? 'Drafting...' : 'Draft Payment Reminder'}
            </Button>
          </form>

          {reminderOutput && (
            <textarea
              rows={5}
              value={reminderOutput}
              onChange={(e) => setReminderOutput(e.target.value)}
              className={textareaClassName}
            />
          )}
        </Card>
      </div>
    </div>
  );
}
