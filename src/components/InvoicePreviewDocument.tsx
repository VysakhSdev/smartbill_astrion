import React from 'react';
import { formatMoney, type ComputedLineItem } from '../../shared/invoiceMath';

export interface InvoicePreviewData {
  invoiceNumber: string;
  status: 'draft' | 'issued' | 'cancelled';
  paymentStatus: 'unpaid' | 'partial' | 'paid' | 'overdue';
  issueDate: string;
  dueDate: string;
  paymentTerms: string;
  currency: string;
  locale?: string;
  businessSnapshot: {
    businessName: string;
    logo?: string;
    email?: string;
    phone?: string;
    website?: string;
    address?: {
      street?: string;
      city?: string;
      state?: string;
      postalCode?: string;
      country?: string;
    };
    taxSettings?: {
      taxName?: string;
      taxRegistrationNumber?: string;
    };
  };
  customerSnapshot: {
    name?: string;
    company?: string;
    email?: string;
    phone?: string;
    taxNumber?: string;
    address?: {
      street?: string;
      city?: string;
      state?: string;
      postalCode?: string;
      country?: string;
    };
  };
  items: ComputedLineItem[];
  subtotalMinor: number;
  discountMinor: number;
  taxTotalMinor: number;
  totalMinor: number;
  paidMinor: number;
  balanceMinor: number;
  notes?: string;
  paymentInstructions?: string;
  terms?: string;
}

export function InvoicePreviewDocument({ invoice }: { invoice: InvoicePreviewData }) {
  const biz = invoice.businessSnapshot;
  const cust = invoice.customerSnapshot;
  const fmt = (m: number) => formatMoney(m || 0, invoice.currency, invoice.locale);

  const statusText =
    invoice.status === 'cancelled'
      ? 'CANCELLED'
      : invoice.status === 'draft'
        ? 'DRAFT PREVIEW'
        : invoice.paymentStatus.toUpperCase();

  const statusColor =
    statusText === 'PAID'
      ? 'text-[#16A34A] bg-green-50 border-green-200'
      : statusText === 'OVERDUE' || statusText === 'CANCELLED'
        ? 'text-[#DC2626] bg-red-50 border-red-200'
        : statusText === 'DRAFT PREVIEW'
          ? 'text-[#6B7280] bg-slate-100 border-slate-200'
          : 'text-[#D97706] bg-amber-50 border-amber-200';

  return (
    <div className="invoice-paper rounded-xl border border-[#E5E7EB] bg-white text-[#111827] p-6 sm:p-8 shadow-sm">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#E5E7EB] pb-6">
        <div className="space-y-1">
          {biz.logo && (
            <img
              src={biz.logo}
              alt={biz.businessName}
              className="mb-2 h-10 w-auto object-contain"
            />
          )}
          <h2 className="font-display text-lg font-bold text-[#172554]">
            {biz.businessName || 'Your Business'}
          </h2>
          <p className="text-xs text-[#6B7280]">
            {[
              biz.address?.street,
              biz.address?.city,
              biz.address?.state,
              biz.address?.postalCode,
              biz.address?.country,
            ]
              .filter(Boolean)
              .join(', ')}
          </p>
          <p className="text-xs text-[#6B7280]">
            {[biz.email, biz.phone].filter(Boolean).join(' · ')}
          </p>
          {biz.taxSettings?.taxRegistrationNumber && (
            <p className="text-xs font-mono text-[#4B5563]">
              {biz.taxSettings.taxName || 'Tax ID'}: {biz.taxSettings.taxRegistrationNumber}
            </p>
          )}
        </div>

        <div className="sm:text-right space-y-1.5">
          <p className="font-display text-xl font-bold tracking-tight text-[#2563EB]">INVOICE</p>
          <p className="font-mono text-sm font-semibold text-[#172554]">{invoice.invoiceNumber}</p>
          <div>
            <span
              className={`inline-block whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-semibold ${statusColor}`}
            >
              {statusText}
            </span>
          </div>
          <div className="pt-1 text-xs text-[#6B7280] space-y-0.5">
            <p className="whitespace-nowrap">
              Issue Date: <span className="font-mono text-[#111827]">{invoice.issueDate}</span>
            </p>
            <p className="whitespace-nowrap">
              Due Date: <span className="font-mono text-[#111827]">{invoice.dueDate}</span>
            </p>
            <p className="whitespace-nowrap">Terms: {invoice.paymentTerms}</p>
          </div>
        </div>
      </div>

      {/* Bill To */}
      <div className="py-5 border-b border-[#E5E7EB]">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">Bill To</p>
        <p className="mt-1 text-sm font-bold text-[#172554]">
          {cust?.name || 'Select a customer'}
        </p>
        {cust?.company && <p className="text-xs text-[#4B5563]">{cust.company}</p>}
        <p className="text-xs text-[#6B7280]">
          {[
            cust?.address?.street,
            cust?.address?.city,
            cust?.address?.state,
            cust?.address?.postalCode,
            cust?.address?.country,
          ]
            .filter(Boolean)
            .join(', ')}
        </p>
        {cust?.email && <p className="text-xs text-[#6B7280]">{cust.email}</p>}
        {cust?.taxNumber && (
          <p className="text-xs font-mono text-[#4B5563]">Tax ID: {cust.taxNumber}</p>
        )}
      </div>

      {/* Items Table */}
      <div className="mt-5 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E5E7EB] bg-[#EFF6FF] text-[11px] font-semibold uppercase tracking-wider text-[#172554]">
              <th className="px-3 py-2">Item</th>
              <th className="px-3 py-2 text-right">Qty</th>
              <th className="px-3 py-2 text-right">Price</th>
              <th className="px-3 py-2 text-right">Tax</th>
              <th className="px-3 py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB] text-xs text-[#111827]">
            {invoice.items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-[#6B7280]">
                  Add line items to preview invoice totals.
                </td>
              </tr>
            ) : (
              invoice.items.map((item, idx) => (
                <tr key={idx}>
                  <td className="px-3 py-2.5 align-top">
                    <p className="font-semibold text-[#111827]">{item.name || 'Untitled Item'}</p>
                    {item.description && (
                      <p className="mt-0.5 text-[11px] text-[#6B7280] whitespace-pre-line">
                        {item.description}
                      </p>
                    )}
                    {item.lineDiscountMinor > 0 && (
                      <p className="mt-0.5 text-[11px] font-medium text-[#16A34A]">
                        Line discount:{' '}
                        <span className="whitespace-nowrap">-{fmt(item.lineDiscountMinor)}</span>
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right align-top font-mono tabular-nums">
                    {item.quantity}
                  </td>
                  <td className="px-3 py-2.5 text-right align-top font-mono tabular-nums">
                    {fmt(item.unitPriceMinor)}
                  </td>
                  <td className="px-3 py-2.5 text-right align-top font-mono tabular-nums">
                    {item.taxRate}%
                  </td>
                  <td className="px-3 py-2.5 text-right align-top font-mono tabular-nums font-semibold">
                    {fmt(item.lineTotalMinor)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Totals */}
      <div className="mt-6 flex justify-end">
        <div className="w-full max-w-[260px] space-y-2 text-xs">
          <div className="flex justify-between text-[#4B5563]">
            <span>Subtotal</span>
            <span className="font-mono tabular-nums">{fmt(invoice.subtotalMinor)}</span>
          </div>
          {invoice.discountMinor > 0 && (
            <div className="flex justify-between text-[#16A34A]">
              <span>Discount</span>
              <span className="font-mono tabular-nums">-{fmt(invoice.discountMinor)}</span>
            </div>
          )}
          <div className="flex justify-between text-[#4B5563]">
            <span>{biz.taxSettings?.taxName || 'Tax'}</span>
            <span className="font-mono tabular-nums">{fmt(invoice.taxTotalMinor)}</span>
          </div>
          <div className="flex justify-between border-t border-[#E5E7EB] pt-2 text-sm font-bold text-[#172554]">
            <span>Grand Total</span>
            <span className="font-mono tabular-nums">{fmt(invoice.totalMinor)}</span>
          </div>
          <div className="flex justify-between text-[#16A34A]">
            <span>Amount Paid</span>
            <span className="font-mono tabular-nums">{fmt(invoice.paidMinor)}</span>
          </div>
          <div className="flex justify-between border-t border-[#E5E7EB] pt-2 text-sm font-bold">
            <span className="text-[#172554]">Balance Due</span>
            <span
              className={`font-mono tabular-nums ${
                invoice.balanceMinor > 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
              }`}
            >
              {fmt(invoice.balanceMinor)}
            </span>
          </div>
        </div>
      </div>

      {/* Notes & Terms */}
      {(invoice.paymentInstructions || invoice.notes || invoice.terms) && (
        <div className="mt-6 border-t border-[#E5E7EB] pt-4 space-y-3 text-xs text-[#4B5563]">
          {invoice.paymentInstructions && (
            <div>
              <p className="font-semibold text-[#172554]">Payment Instructions</p>
              <p className="mt-0.5 whitespace-pre-line">{invoice.paymentInstructions}</p>
            </div>
          )}
          {invoice.notes && (
            <div>
              <p className="font-semibold text-[#172554]">Notes</p>
              <p className="mt-0.5 whitespace-pre-line">{invoice.notes}</p>
            </div>
          )}
          {invoice.terms && (
            <div>
              <p className="font-semibold text-[#172554]">Terms & Conditions</p>
              <p className="mt-0.5 whitespace-pre-line">{invoice.terms}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
