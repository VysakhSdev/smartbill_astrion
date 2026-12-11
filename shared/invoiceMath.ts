export type CurrencyCode =
  | 'INR'
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'AUD'
  | 'CAD'
  | 'SGD'
  | 'AED'
  | 'JPY'
  | 'BHD'
  | 'KWD';

export interface CurrencySpec {
  code: string;
  symbol: string;
  name: string;
  decimals: number;
  defaultLocale: string;
}

export const CURRENCIES: Record<string, CurrencySpec> = {
  INR: { code: 'INR', symbol: '₹', name: 'Indian Rupee', decimals: 2, defaultLocale: 'en-IN' },
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', decimals: 2, defaultLocale: 'en-US' },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', decimals: 2, defaultLocale: 'de-DE' },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', decimals: 2, defaultLocale: 'en-GB' },
  AUD: { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', decimals: 2, defaultLocale: 'en-AU' },
  CAD: { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', decimals: 2, defaultLocale: 'en-CA' },
  SGD: { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', decimals: 2, defaultLocale: 'en-SG' },
  AED: { code: 'AED', symbol: 'AED', name: 'UAE Dirham', decimals: 2, defaultLocale: 'en-AE' },
  JPY: { code: 'JPY', symbol: '¥', name: 'Japanese Yen', decimals: 0, defaultLocale: 'ja-JP' },
  BHD: { code: 'BHD', symbol: 'BD', name: 'Bahraini Dinar', decimals: 3, defaultLocale: 'en-BH' },
  KWD: { code: 'KWD', symbol: 'KD', name: 'Kuwaiti Dinar', decimals: 3, defaultLocale: 'en-KW' },
};

export function getCurrencyDecimals(currency: string): number {
  return CURRENCIES[currency.toUpperCase()]?.decimals ?? 2;
}

export function getMinorFactor(currency: string): number {
  return Math.pow(10, getCurrencyDecimals(currency));
}

export function toMinorUnits(majorAmount: number, currency: string): number {
  if (!Number.isFinite(majorAmount)) return 0;
  const factor = getMinorFactor(currency);
  return Math.round(majorAmount * factor);
}

export function fromMinorUnits(minorAmount: number, currency: string): number {
  if (!Number.isFinite(minorAmount)) return 0;
  const factor = getMinorFactor(currency);
  return minorAmount / factor;
}

export function formatMoney(
  minorAmount: number,
  currency: string = 'INR',
  locale?: string
): string {
  const code = currency.toUpperCase();
  const spec = CURRENCIES[code];
  const decimals = spec?.decimals ?? 2;
  const resolvedLocale = locale || spec?.defaultLocale || 'en-US';
  const major = fromMinorUnits(minorAmount || 0, code);
  try {
    return new Intl.NumberFormat(resolvedLocale, {
      style: 'currency',
      currency: code,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(major);
  } catch {
    return `${spec?.symbol || code + ' '}${major.toFixed(decimals)}`;
  }
}

export type DiscountType = 'percentage' | 'fixed';

export interface LineItemInput {
  productId?: string | null;
  name: string;
  description?: string;
  sku?: string;
  unit?: string;
  quantity: number;
  unitPriceMinor: number;
  discountType?: DiscountType;
  discountValue?: number; // percentage (0-100) or minor units if fixed
  taxRate: number; // percentage e.g. 18 for 18%
}

export interface ComputedLineItem extends LineItemInput {
  discountType: DiscountType;
  discountValue: number;
  lineSubtotalMinor: number;
  lineDiscountMinor: number;
  lineTaxableMinor: number;
  lineTaxMinor: number;
  lineTotalMinor: number;
}

export interface InvoiceTotalsInput {
  items: LineItemInput[];
  invoiceDiscountType?: DiscountType;
  invoiceDiscountValue?: number;
  paidMinor?: number;
}

export interface InvoiceTotalsResult {
  items: ComputedLineItem[];
  subtotalMinor: number;
  discountMinor: number;
  taxTotalMinor: number;
  totalMinor: number;
  paidMinor: number;
  balanceMinor: number;
}

export function computeLineItem(item: LineItemInput): ComputedLineItem {
  const qty = Math.max(0, Number(item.quantity) || 0);
  const unitPrice = Math.max(0, Math.round(Number(item.unitPriceMinor) || 0));
  const taxRate = Math.max(0, Math.min(100, Number(item.taxRate) || 0));
  const discountType: DiscountType = item.discountType === 'fixed' ? 'fixed' : 'percentage';
  const rawDiscount = Math.max(0, Number(item.discountValue) || 0);

  const lineSubtotalMinor = Math.round(qty * unitPrice);

  let lineDiscountMinor = 0;
  if (discountType === 'percentage') {
    const pct = Math.min(100, rawDiscount);
    lineDiscountMinor = Math.round((lineSubtotalMinor * pct) / 100);
  } else {
    lineDiscountMinor = Math.min(lineSubtotalMinor, Math.round(rawDiscount));
  }

  const lineTaxableMinor = Math.max(0, lineSubtotalMinor - lineDiscountMinor);
  const lineTaxMinor = Math.round((lineTaxableMinor * taxRate) / 100);
  const lineTotalMinor = lineTaxableMinor + lineTaxMinor;

  return {
    ...item,
    quantity: qty,
    unitPriceMinor: unitPrice,
    taxRate,
    discountType,
    discountValue: rawDiscount,
    lineSubtotalMinor,
    lineDiscountMinor,
    lineTaxableMinor,
    lineTaxMinor,
    lineTotalMinor,
  };
}

export function computeInvoiceTotals(input: InvoiceTotalsInput): InvoiceTotalsResult {
  const computedItems = (input.items || []).map(computeLineItem);

  const subtotalMinor = computedItems.reduce((acc, it) => acc + it.lineSubtotalMinor, 0);
  const itemDiscountMinor = computedItems.reduce((acc, it) => acc + it.lineDiscountMinor, 0);
  const itemTaxTotalMinor = computedItems.reduce((acc, it) => acc + it.lineTaxMinor, 0);
  const itemsTaxableSum = computedItems.reduce((acc, it) => acc + it.lineTaxableMinor, 0);

  let extraDiscountMinor = 0;
  const invDiscountType: DiscountType =
    input.invoiceDiscountType === 'fixed' ? 'fixed' : 'percentage';
  const rawInvDiscount = Math.max(0, Number(input.invoiceDiscountValue) || 0);

  if (rawInvDiscount > 0 && itemsTaxableSum > 0) {
    if (invDiscountType === 'percentage') {
      const pct = Math.min(100, rawInvDiscount);
      extraDiscountMinor = Math.round((itemsTaxableSum * pct) / 100);
    } else {
      extraDiscountMinor = Math.min(itemsTaxableSum, Math.round(rawInvDiscount));
    }
  }

  // Proportionally reduce tax if an invoice-level discount is applied
  let taxTotalMinor = itemTaxTotalMinor;
  if (extraDiscountMinor > 0 && itemsTaxableSum > 0) {
    const ratio = Math.max(0, itemsTaxableSum - extraDiscountMinor) / itemsTaxableSum;
    taxTotalMinor = Math.round(itemTaxTotalMinor * ratio);
  }

  const discountMinor = itemDiscountMinor + extraDiscountMinor;
  const totalMinor = Math.max(0, subtotalMinor - discountMinor + taxTotalMinor);
  const paidMinor = Math.max(0, Math.min(totalMinor, Math.round(Number(input.paidMinor) || 0)));
  const balanceMinor = Math.max(0, totalMinor - paidMinor);

  return {
    items: computedItems,
    subtotalMinor,
    discountMinor,
    taxTotalMinor,
    totalMinor,
    paidMinor,
    balanceMinor,
  };
}

export type InvoiceLifecycleStatus = 'draft' | 'issued' | 'cancelled';
export type InvoicePaymentStatus = 'unpaid' | 'partial' | 'paid' | 'overdue';

export function derivePaymentStatus(params: {
  status: InvoiceLifecycleStatus;
  totalMinor: number;
  paidMinor: number;
  dueDate: string | Date;
  now?: Date;
}): InvoicePaymentStatus {
  if (params.status === 'cancelled') return 'unpaid';
  const total = Math.max(0, params.totalMinor);
  const paid = Math.max(0, params.paidMinor);
  if (total === 0 && params.status === 'issued') return 'paid';
  if (paid >= total && total > 0) return 'paid';

  const due = new Date(params.dueDate);
  const now = params.now || new Date();
  // Compare dates by UTC date string to avoid timezone flip on same day
  const dueDay = due.toISOString().slice(0, 10);
  const today = now.toISOString().slice(0, 10);

  if (params.status === 'issued' && today > dueDay && paid < total) {
    return 'overdue';
  }
  if (paid > 0 && paid < total) {
    return 'partial';
  }
  return 'unpaid';
}
