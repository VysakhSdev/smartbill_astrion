import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.ts';
import { AppError } from '../utils/errors.ts';
import { AIUsageRepo, BusinessRepo, InvoiceRepo } from './repository.ts';
import { getDashboardSummary, getFinancialReports } from './analyticsService.ts';
import { formatMoney } from '../../shared/invoiceMath.ts';

function getGeminiClient(): GoogleGenAI {
  if (!env.GEMINI_API_KEY || env.GEMINI_API_KEY === 'MY_GEMINI_API_KEY') {
    throw new AppError(
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable AI generation.',
      503,
      'AI_NOT_CONFIGURED'
    );
  }
  return new GoogleGenAI({
    apiKey: env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function generateLineItemDescription(params: {
  businessId: string;
  userId: string;
  mode: 'invoice' | 'quotation';
  itemName: string;
  context?: string;
}) {
  const business = BusinessRepo.findById(params.businessId);
  const ai = getGeminiClient();

  try {
    const response = await ai.models.generateContent({
      model: env.GEMINI_MODEL || 'gemini-4-hydrogen',
      contents: `Write a concise, clear, client-ready ${params.mode} line item description (2-3 sentences max, plain text, no markdown bullets) for:
Business: ${business?.businessName || 'Service Business'} (${business?.businessType || 'Services'})
Item/Service: ${params.itemName}
Additional context: ${params.context || 'Standard professional delivery'}`,
      config: {
        systemInstruction:
          'You are a commercial billing copywriter. Produce crisp, accurate scope descriptions for invoices and quotations. Never invent prices, taxes, or contract terms.',
      },
    });

    const text = (response.text || '').trim();
    if (!text) throw new AppError('Empty response from Gemini API.', 502, 'AI_UPSTREAM_ERROR');
    AIUsageRepo.recordUsage(params.businessId, params.userId, `${params.mode}_description`);
    return { text, usage: AIUsageRepo.getMonthlyUsage(params.businessId) };
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    throw new AppError(
      `AI generation failed: ${err?.message || 'Upstream Gemini API error.'}`,
      502,
      'AI_UPSTREAM_ERROR'
    );
  }
}

export async function generatePaymentReminder(params: {
  businessId: string;
  userId: string;
  invoiceId: string;
  tone: 'polite' | 'firm' | 'urgent';
}) {
  const business = BusinessRepo.findById(params.businessId);
  const invoice = InvoiceRepo.findById(params.businessId, params.invoiceId);
  if (!invoice || !business) {
    throw new AppError('Invoice not found for your business workspace.', 404, 'NOT_FOUND');
  }

  const ai = getGeminiClient();
  const balanceStr = formatMoney(invoice.balanceMinor, invoice.currency, business.locale);
  const totalStr = formatMoney(invoice.totalMinor, invoice.currency, business.locale);

  try {
    const response = await ai.models.generateContent({
      model: env.GEMINI_MODEL || 'gemini-4-hydrogen',
      contents: `Draft a ${params.tone} payment reminder email for an invoice using ONLY these verified figures:
Sender Business: ${business.businessName} (${business.email})
Customer Name: ${invoice.customerSnapshot.name}${invoice.customerSnapshot.company ? ` (${invoice.customerSnapshot.company})` : ''}
Invoice Number: ${invoice.invoiceNumber}
Issue Date: ${invoice.issueDate}
Due Date: ${invoice.dueDate}
Total Amount: ${totalStr}
Remaining Balance Due: ${balanceStr}
Payment Instructions: ${invoice.paymentInstructions || 'Please refer to the attached invoice for payment details.'}
Status: ${invoice.paymentStatus}

Output a clear Subject line followed by the email body. Keep it concise and professional.`,
      config: {
        systemInstruction:
          'You are a polite accounts-receivable assistant. Never alter invoice numbers, dates, or monetary amounts. Use only the provided verified figures.',
      },
    });

    const text = (response.text || '').trim();
    if (!text) throw new AppError('Empty response from Gemini API.', 502, 'AI_UPSTREAM_ERROR');
    AIUsageRepo.recordUsage(params.businessId, params.userId, 'payment_reminder');
    return { text, usage: AIUsageRepo.getMonthlyUsage(params.businessId) };
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    throw new AppError(
      `AI reminder generation failed: ${err?.message || 'Upstream Gemini API error.'}`,
      502,
      'AI_UPSTREAM_ERROR'
    );
  }
}

export async function generateBusinessSummary(params: {
  businessId: string;
  userId: string;
  prompt: string;
  focus: 'performance' | 'expenses' | 'communication' | 'general';
}) {
  const business = BusinessRepo.findById(params.businessId);
  if (!business) throw new AppError('Business not found', 404, 'NOT_FOUND');

  const dash = getDashboardSummary(params.businessId, { range: 'month' });
  const reports = getFinancialReports(params.businessId, { range: 'year' });
  const fmt = (m: number) => formatMoney(m, business.currency, business.locale);

  const authorizedMetrics = {
    businessName: business.businessName,
    currency: business.currency,
    thisMonth: {
      invoiced: fmt(dash.kpis.totalInvoicedMinor),
      collected: fmt(dash.kpis.amountCollectedMinor),
      outstanding: fmt(dash.kpis.outstandingMinor),
      overdue: fmt(dash.kpis.overdueMinor),
      expenses: fmt(dash.kpis.totalExpensesMinor),
      paidInvoices: dash.kpis.paidInvoices,
      pendingInvoices: dash.kpis.pendingInvoices,
    },
    yearToDate: {
      invoiced: fmt(reports.totals.totalInvoicedMinor),
      collected: fmt(reports.totals.totalCollectedMinor),
      expenses: fmt(reports.totals.totalExpensesMinor),
      netCashflow: fmt(reports.totals.netCashflowMinor),
      topExpenseCategories: reports.expensesByCategory.slice(0, 5).map((c) => ({
        category: c.category,
        total: fmt(c.totalMinor),
        entries: c.count,
      })),
      topCustomers: reports.customerRevenue.slice(0, 5).map((c) => ({
        customer: c.company || c.customerName,
        invoiced: fmt(c.invoicedMinor),
        outstanding: fmt(c.outstandingMinor),
      })),
      overdueCount: reports.overdueInvoices.length,
    },
  };

  const ai = getGeminiClient();

  try {
    const response = await ai.models.generateContent({
      model: env.GEMINI_MODEL || 'gemini-4-hydrogen',
      contents: `User question (focus: ${params.focus}): ${params.prompt}

Verified Authorized Business Data (JSON):
${JSON.stringify(authorizedMetrics, null, 2)}`,
      config: {
        systemInstruction:
          'You are SmartBill AI, a read-only business performance analyst. Answer the user strictly using the verified figures provided. Never invent numbers, never claim you edited or sent an invoice, and note clearly that summaries are management insights rather than audited tax advice.',
      },
    });

    const text = (response.text || '').trim();
    if (!text) throw new AppError('Empty response from Gemini API.', 502, 'AI_UPSTREAM_ERROR');
    AIUsageRepo.recordUsage(params.businessId, params.userId, `assistant_${params.focus}`);
    return {
      text,
      contextSnapshot: authorizedMetrics,
      usage: AIUsageRepo.getMonthlyUsage(params.businessId),
    };
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    throw new AppError(
      `AI assistant request failed: ${err?.message || 'Upstream Gemini API error.'}`,
      502,
      'AI_UPSTREAM_ERROR'
    );
  }
}
