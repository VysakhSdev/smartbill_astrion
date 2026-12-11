import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, FileText, X, XCircle } from 'lucide-react';

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-slate-900 ${className}`}
    >
      {children}
    </div>
  );
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

  const variants = {
    primary: 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]',
    secondary:
      'bg-[#EFF6FF] dark:bg-blue-950/60 text-[#172554] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-900/60',
    outline:
      'border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800',
    ghost:
      'text-[#6B7280] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#111827] dark:hover:text-slate-100',
    danger: 'bg-[#DC2626] text-white hover:bg-red-700',
  };

  const sizes = {
    sm: 'h-8 px-3 text-xs',
    md: 'h-10 px-4 text-sm',
    lg: 'h-11 px-5 text-sm',
  };

  return (
    <button className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...props}>
      {children}
    </button>
  );
}

interface FieldProps {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}

export function Field({ label, htmlFor, error, hint, required, children }: FieldProps) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={htmlFor}
        className="block text-xs font-semibold text-[#172554] dark:text-slate-200"
      >
        {label}
        {required && <span className="ml-0.5 text-[#DC2626]">*</span>}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-[#DC2626]">{error}</p>
      ) : hint ? (
        <p className="text-xs text-[#6B7280] dark:text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
}

export const inputClassName =
  'w-full h-10 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-[#111827] dark:text-slate-100 placeholder:text-[#9CA3AF] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-colors';

export const selectClassName =
  'w-full h-10 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-[#111827] dark:text-slate-100 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-colors';

export const textareaClassName =
  'w-full rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-[#111827] dark:text-slate-100 placeholder:text-[#9CA3AF] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-colors';

export function InvoiceStatusBadge({
  status,
  paymentStatus,
}: {
  status: 'draft' | 'issued' | 'cancelled';
  paymentStatus: 'unpaid' | 'partial' | 'paid' | 'overdue';
}) {
  if (status === 'draft') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 text-xs font-medium text-[#6B7280] dark:text-slate-300 whitespace-nowrap">
        <FileText className="h-3 w-3" />
        Draft
      </span>
    );
  }
  if (status === 'cancelled') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
        <XCircle className="h-3 w-3" />
        Cancelled
      </span>
    );
  }
  if (paymentStatus === 'paid') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-green-200 dark:border-green-900 bg-green-50 dark:bg-green-950/60 px-2 py-0.5 text-xs font-medium text-[#16A34A] dark:text-green-400 whitespace-nowrap">
        <CheckCircle2 className="h-3 w-3" />
        Paid
      </span>
    );
  }
  if (paymentStatus === 'overdue') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/60 px-2 py-0.5 text-xs font-medium text-[#DC2626] dark:text-red-400 whitespace-nowrap">
        <AlertTriangle className="h-3 w-3" />
        Overdue
      </span>
    );
  }
  if (paymentStatus === 'partial') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 dark:border-blue-900 bg-[#EFF6FF] dark:bg-blue-950/60 px-2 py-0.5 text-xs font-medium text-[#2563EB] dark:text-blue-400 whitespace-nowrap">
        <Clock className="h-3 w-3" />
        Partial
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 text-xs font-medium text-[#D97706] dark:text-amber-400 whitespace-nowrap">
      <Clock className="h-3 w-3" />
      Issued · Unpaid
    </span>
  );
}

export function SkeletonRows({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="divide-y divide-[#E5E7EB] dark:divide-slate-800">
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div key={rIdx} className="grid gap-4 px-5 py-3.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: cols }).map((__, cIdx) => (
            <div
              key={cIdx}
              className="h-4 animate-pulse rounded bg-slate-200/80 dark:bg-slate-800"
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5E7EB] dark:border-slate-800 bg-[#EFF6FF] dark:bg-slate-800 text-[#2563EB]">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-[#172554] dark:text-slate-100">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-[#6B7280] dark:text-slate-400">{description}</p>
      {actionLabel && onAction && (
        <Button onClick={onAction} className="mt-5">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-xl border border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E5E7EB] dark:border-slate-800 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#172554] dark:text-slate-100">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-[#6B7280] dark:text-slate-400">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="rounded-lg p-1.5 text-[#6B7280] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#111827] dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = true,
  loading = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <p className="text-sm leading-relaxed text-[#6B7280] dark:text-slate-300">{message}</p>
      <div className="mt-6 flex items-center justify-end gap-3">
        <Button variant="outline" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} disabled={loading}>
          {loading ? 'Processing...' : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
