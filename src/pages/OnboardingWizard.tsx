import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ArrowLeft, ArrowRight } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiRequest } from '../services/api';
import { CURRENCIES } from '../../shared/invoiceMath';
import {
  Button,
  Card,
  Field,
  inputClassName,
  selectClassName,
  textareaClassName,
} from '../components/ui/Primitives';

const STEPS = [
  'Business Info',
  'Address',
  'Financial Settings',
  'Invoice Config',
  'Complete Setup',
];

const COUNTRY_PRESETS: Record<string, { currency: string; locale: string; taxName: string; rate: number }> = {
  India: { currency: 'INR', locale: 'en-IN', taxName: 'GST', rate: 18 },
  'United States': { currency: 'USD', locale: 'en-US', taxName: 'Sales Tax', rate: 8.25 },
  'United Kingdom': { currency: 'GBP', locale: 'en-GB', taxName: 'VAT', rate: 20 },
  Germany: { currency: 'EUR', locale: 'de-DE', taxName: 'VAT', rate: 19 },
  Singapore: { currency: 'SGD', locale: 'en-SG', taxName: 'GST', rate: 9 },
  Australia: { currency: 'AUD', locale: 'en-AU', taxName: 'GST', rate: 10 },
  UAE: { currency: 'AED', locale: 'en-AE', taxName: 'VAT', rate: 5 },
};

export default function OnboardingWizard() {
  const { user, setBusinessState } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    businessName: '',
    businessType: 'Consulting & Services',
    email: user?.email || '',
    phone: '',
    website: '',
    street: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
    currency: 'INR',
    locale: 'en-IN',
    taxName: 'GST',
    taxRegistrationNumber: '',
    defaultTaxRate: 18,
    invoicePrefix: 'INV-',
    nextInvoiceNumber: 1001,
    defaultPaymentTerms: 'Net 15',
    defaultNotes: 'Thank you for your business.',
    logo: '',
  });

  const handleCountryChange = (country: string) => {
    const preset = COUNTRY_PRESETS[country];
    if (preset) {
      setForm((f) => ({
        ...f,
        country,
        currency: preset.currency,
        locale: preset.locale,
        taxName: preset.taxName,
        defaultTaxRate: preset.rate,
      }));
    } else {
      setForm((f) => ({ ...f, country }));
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 200 * 1024) {
      notify('Logo image must be under 200 KB', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((f) => ({ ...f, logo: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFinish = async () => {
    if (!form.businessName.trim() || !form.email.trim()) {
      notify('Please provide your business name and email.', 'error');
      setStep(0);
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest<{ business: any }>('/business', {
        method: 'POST',
        body: JSON.stringify({
          businessName: form.businessName,
          businessType: form.businessType,
          email: form.email,
          phone: form.phone,
          website: form.website,
          logo: form.logo,
          country: form.country,
          currency: form.currency,
          locale: form.locale,
          address: {
            street: form.street,
            city: form.city,
            state: form.state,
            postalCode: form.postalCode,
            country: form.country,
          },
          taxSettings: {
            taxName: form.taxName,
            taxRegistrationNumber: form.taxRegistrationNumber,
            defaultTaxRate: Number(form.defaultTaxRate),
            taxInclusive: false,
          },
          invoicePrefix: form.invoicePrefix,
          nextInvoiceNumber: Number(form.nextInvoiceNumber),
          defaultPaymentTerms: form.defaultPaymentTerms,
          defaultNotes: form.defaultNotes,
          onboardingCompleted: true,
        }),
      });
      setBusinessState(res.business);
      notify('Business workspace created!', 'success');
      navigate('/dashboard');
    } catch (err: any) {
      notify(err.message || 'Failed to save business settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] dark:bg-slate-950 px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="text-center mb-8">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[#172554] text-white font-display font-bold text-sm">
            SB
          </div>
          <h1 className="mt-3 font-display text-2xl font-bold text-[#172554] dark:text-white">
            Set up your business workspace
          </h1>
          <p className="mt-1 text-sm text-[#6B7280] dark:text-slate-400">
            Configure your regional currency, tax rules, and invoice defaults.
          </p>
        </div>

        {/* Stepper */}
        <div className="mb-6 grid grid-cols-5 gap-2">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => idx <= step && setStep(idx)}
              className={`rounded-lg border px-2 py-2 text-center text-[11px] font-semibold transition-colors ${
                idx === step
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                  : idx < step
                    ? 'border-green-200 bg-green-50 text-[#16A34A]'
                    : 'border-[#E5E7EB] bg-white text-[#6B7280]'
              }`}
            >
              <span className="block truncate">{idx + 1}. {label}</span>
            </button>
          ))}
        </div>

        <Card className="p-6 sm:p-8">
          {step === 0 && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold text-[#172554] dark:text-white">
                Business Information
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Business Name" required>
                  <input
                    value={form.businessName}
                    onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                    placeholder="Apex Studio & Advisory"
                    className={inputClassName}
                  />
                </Field>
                <Field label="Business Type">
                  <select
                    value={form.businessType}
                    onChange={(e) => setForm({ ...form, businessType: e.target.value })}
                    className={selectClassName}
                  >
                    <option>Consulting & Services</option>
                    <option>Retail Shop</option>
                    <option>Freelancer / Independent</option>
                    <option>Agency</option>
                    <option>Software & Technology</option>
                    <option>Other</option>
                  </select>
                </Field>
                <Field label="Billing Email" required>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className={inputClassName}
                  />
                </Field>
                <Field label="Phone">
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+91 98204 51290"
                    className={inputClassName}
                  />
                </Field>
              </div>
              <Field label="Website">
                <input
                  value={form.website}
                  onChange={(e) => setForm({ ...form, website: e.target.value })}
                  placeholder="https://yourbusiness.com"
                  className={inputClassName}
                />
              </Field>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold text-[#172554] dark:text-white">
                Business Address
              </h2>
              <Field label="Country">
                <select
                  value={form.country}
                  onChange={(e) => handleCountryChange(e.target.value)}
                  className={selectClassName}
                >
                  <option value="India">India</option>
                  <option value="United States">United States</option>
                  <option value="United Kingdom">United Kingdom</option>
                  <option value="Germany">Germany</option>
                  <option value="Singapore">Singapore</option>
                  <option value="Australia">Australia</option>
                  <option value="UAE">UAE</option>
                  <option value="Other">Other</option>
                </select>
              </Field>
              <Field label="Street Address">
                <input
                  value={form.street}
                  onChange={(e) => setForm({ ...form, street: e.target.value })}
                  placeholder="402 Crescent Trade Tower"
                  className={inputClassName}
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label="City">
                  <input
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className={inputClassName}
                  />
                </Field>
                <Field label="State / Province">
                  <input
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                    className={inputClassName}
                  />
                </Field>
                <Field label="Postal Code">
                  <input
                    value={form.postalCode}
                    onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                    className={inputClassName}
                  />
                </Field>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold text-[#172554] dark:text-white">
                Financial & Regional Tax Settings
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Currency">
                  <select
                    value={form.currency}
                    onChange={(e) => {
                      const c = e.target.value;
                      setForm({
                        ...form,
                        currency: c,
                        locale: CURRENCIES[c]?.defaultLocale || form.locale,
                      });
                    }}
                    className={selectClassName}
                  >
                    {Object.values(CURRENCIES).map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.symbol}) — {c.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Locale Format">
                  <input
                    value={form.locale}
                    onChange={(e) => setForm({ ...form, locale: e.target.value })}
                    className={inputClassName}
                  />
                </Field>
                <Field label="Tax Label (e.g. GST, VAT, Sales Tax)">
                  <input
                    value={form.taxName}
                    onChange={(e) => setForm({ ...form, taxName: e.target.value })}
                    className={inputClassName}
                  />
                </Field>
                <Field label="Default Tax Rate (%)">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={form.defaultTaxRate}
                    onChange={(e) => setForm({ ...form, defaultTaxRate: Number(e.target.value) })}
                    className={inputClassName}
                  />
                </Field>
              </div>
              <Field label="Tax Registration Number (Optional)">
                <input
                  value={form.taxRegistrationNumber}
                  onChange={(e) => setForm({ ...form, taxRegistrationNumber: e.target.value })}
                  placeholder="GSTIN / EIN / VAT ID"
                  className={inputClassName}
                />
              </Field>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold text-[#172554] dark:text-white">
                Invoice Configuration
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label="Invoice Prefix">
                  <input
                    value={form.invoicePrefix}
                    onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })}
                    className={inputClassName}
                  />
                </Field>
                <Field label="Starting Number">
                  <input
                    type="number"
                    min={1}
                    value={form.nextInvoiceNumber}
                    onChange={(e) => setForm({ ...form, nextInvoiceNumber: Number(e.target.value) })}
                    className={inputClassName}
                  />
                </Field>
                <Field label="Default Terms">
                  <select
                    value={form.defaultPaymentTerms}
                    onChange={(e) => setForm({ ...form, defaultPaymentTerms: e.target.value })}
                    className={selectClassName}
                  >
                    <option>Due on Receipt</option>
                    <option>Net 7</option>
                    <option>Net 15</option>
                    <option>Net 30</option>
                    <option>Net 45</option>
                  </select>
                </Field>
              </div>
              <Field label="Default Invoice Notes">
                <textarea
                  rows={2}
                  value={form.defaultNotes}
                  onChange={(e) => setForm({ ...form, defaultNotes: e.target.value })}
                  className={textareaClassName}
                />
              </Field>
              <Field label="Business Logo (Optional, max 200 KB)">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoUpload}
                  className="block w-full text-xs text-[#6B7280]"
                />
                {form.logo && (
                  <img src={form.logo} alt="Uploaded business logo" className="mt-2 h-12 rounded border border-[#E5E7EB]" />
                )}
              </Field>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-50 text-[#16A34A]">
                  <Check className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#172554] dark:text-white">
                    Ready to launch your workspace
                  </h2>
                  <p className="text-xs text-[#6B7280]">Review your business setup below.</p>
                </div>
              </div>

              <div className="rounded-xl border border-[#E5E7EB] dark:border-slate-800 bg-[#F5F7FB] dark:bg-slate-950 p-4 space-y-2 text-xs">
                <p><span className="font-semibold text-[#172554] dark:text-slate-200">Business:</span> {form.businessName || 'Not set'} ({form.businessType})</p>
                <p><span className="font-semibold text-[#172554] dark:text-slate-200">Region & Currency:</span> {form.country} · {form.currency} ({form.locale})</p>
                <p><span className="font-semibold text-[#172554] dark:text-slate-200">Tax Rule:</span> {form.taxName} {form.defaultTaxRate}% {form.taxRegistrationNumber ? `(${form.taxRegistrationNumber})` : ''}</p>
                <p><span className="font-semibold text-[#172554] dark:text-slate-200">First Invoice:</span> {form.invoicePrefix}{form.nextInvoiceNumber} · {form.defaultPaymentTerms}</p>
              </div>
            </div>
          )}

          <div className="mt-8 flex items-center justify-between border-t border-[#E5E7EB] dark:border-slate-800 pt-5">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0 || saving}
            >
              <ArrowLeft className="h-4 w-4" />
              Previous
            </Button>

            {step < STEPS.length - 1 ? (
              <Button
                type="button"
                onClick={() => {
                  if (step === 0 && !form.businessName.trim()) {
                    notify('Enter your business name to continue', 'warning');
                    return;
                  }
                  setStep((s) => s + 1);
                }}
              >
                Next Step
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button type="button" onClick={handleFinish} disabled={saving}>
                {saving ? 'Creating Workspace...' : 'Complete Setup & Open Dashboard'}
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
