import React, { useState } from 'react';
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

export function BusinessSettingsPage() {
  const { business, setBusinessState } = useAuth();
  const { notify } = useToast();
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    businessName: business?.businessName || '',
    businessType: business?.businessType || 'Services',
    email: business?.email || '',
    phone: business?.phone || '',
    website: business?.website || '',
    logo: business?.logo || '',
    street: business?.address?.street || '',
    city: business?.address?.city || '',
    state: business?.address?.state || '',
    postalCode: business?.address?.postalCode || '',
    country: business?.country || 'India',
    currency: business?.currency || 'INR',
    locale: business?.locale || 'en-IN',
  });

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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ business: any }>('/business/me', {
        method: 'PATCH',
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
        }),
      });
      setBusinessState(res.business);
      notify('Business settings saved', 'success');
    } catch (err: any) {
      notify(err.message || 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172554] dark:text-white">
          Business Settings
        </h1>
        <p className="mt-1 text-sm text-[#6B7280] dark:text-slate-400">
          Update your company profile, regional currency, and branding
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Business Name" required>
              <input
                required
                value={form.businessName}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                className={inputClassName}
              />
            </Field>
            <Field label="Business Type">
              <input
                value={form.businessType}
                onChange={(e) => setForm({ ...form, businessType: e.target.value })}
                className={inputClassName}
              />
            </Field>
            <Field label="Billing Email" required>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={inputClassName}
              />
            </Field>
            <Field label="Phone">
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={inputClassName}
              />
            </Field>
            <Field label="Currency">
              <select
                value={form.currency}
                onChange={(e) => {
                  const nextCurr = e.target.value;
                  setForm({
                    ...form,
                    currency: nextCurr,
                    locale: CURRENCIES[nextCurr]?.defaultLocale || form.locale,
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
            <Field label="Locale">
              <input
                value={form.locale}
                onChange={(e) => setForm({ ...form, locale: e.target.value })}
                className={inputClassName}
              />
            </Field>
          </div>

          <Field label="Website">
            <input
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              className={inputClassName}
            />
          </Field>

          <Field label="Street Address">
            <input
              value={form.street}
              onChange={(e) => setForm({ ...form, street: e.target.value })}
              className={inputClassName}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <Field label="City">
              <input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className={inputClassName}
              />
            </Field>
            <Field label="State">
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
            <Field label="Country">
              <input
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                className={inputClassName}
              />
            </Field>
          </div>

          <Field label="Business Logo (Optional, max 200 KB)">
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleLogoUpload}
              className="block w-full text-xs text-[#6B7280]"
            />
            {form.logo && (
              <img src={form.logo} alt="Business logo" className="mt-2 h-12 rounded border border-[#E5E7EB]" />
            )}
          </Field>

          <div className="pt-2">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Business Settings'}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-6">
        <h2 className="font-display text-base font-bold text-[#172554] dark:text-white">
          Workspace Access
        </h2>
        <p className="mt-1 text-xs text-[#6B7280] dark:text-slate-400">
          Current plan: <span className="font-semibold uppercase text-[#16A34A]">100% Free Forever</span> ·{' '}
          Unlimited invoices, customers, PDF exports, financial reports, and AI assistant usage.
        </p>
      </Card>
    </div>
  );
}

export function ProfileSettingsPage() {
  const { user, setUserState } = useAuth();
  const { notify } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [savingName, setSavingName] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPass, setSavingPass] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingName(true);
    try {
      const res = await apiRequest<{ user: any }>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name }),
      });
      setUserState(res.user);
      notify('Profile updated', 'success');
    } catch (err: any) {
      notify(err.message || 'Update failed', 'error');
    } finally {
      setSavingName(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPass(true);
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      notify('Password updated', 'success');
    } catch (err: any) {
      notify(err.message || 'Failed to update password', 'error');
    } finally {
      setSavingPass(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172554] dark:text-white">
          Profile Settings
        </h1>
        <p className="mt-1 text-sm text-[#6B7280]">
          Manage your personal details and account password
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <Field label="Full Name" required>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClassName}
            />
          </Field>
          <Field label="Email Address">
            <input value={user?.email || ''} disabled className={`${inputClassName} opacity-70`} />
          </Field>
          <Button type="submit" disabled={savingName}>
            {savingName ? 'Saving...' : 'Update Profile'}
          </Button>
        </form>
      </Card>

      <Card className="p-6">
        <h2 className="font-display text-base font-bold text-[#172554] dark:text-white mb-4">
          Change Password
        </h2>
        <form onSubmit={handleChangePassword} className="space-y-4">
          <Field label="Current Password" required>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className={inputClassName}
            />
          </Field>
          <Field label="New Password" required>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className={inputClassName}
            />
          </Field>
          <Button type="submit" variant="outline" disabled={savingPass}>
            {savingPass ? 'Updating...' : 'Change Password'}
          </Button>
        </form>
      </Card>
    </div>
  );
}

export function TaxSettingsPage() {
  const { business, setBusinessState } = useAuth();
  const { notify } = useToast();
  const [saving, setSaving] = useState(false);

  const [taxName, setTaxName] = useState(business?.taxSettings?.taxName || 'GST');
  const [taxReg, setTaxReg] = useState(business?.taxSettings?.taxRegistrationNumber || '');
  const [defaultRate, setDefaultRate] = useState(
    String(business?.taxSettings?.defaultTaxRate ?? 18)
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ business: any }>('/business/me', {
        method: 'PATCH',
        body: JSON.stringify({
          taxSettings: {
            taxName,
            taxRegistrationNumber: taxReg,
            defaultTaxRate: Number(defaultRate),
            taxInclusive: false,
          },
        }),
      });
      setBusinessState(res.business);
      notify('Tax settings updated', 'success');
    } catch (err: any) {
      notify(err.message || 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172554] dark:text-white">
          Tax Settings
        </h1>
        <p className="mt-1 text-sm text-[#6B7280] dark:text-slate-400">
          Configure regional tax naming (GST, VAT, Sales Tax), registration ID, and default rate
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSave} className="space-y-4">
          <Field label="Tax Label" required>
            <input
              required
              value={taxName}
              onChange={(e) => setTaxName(e.target.value)}
              placeholder="GST / VAT / Sales Tax"
              className={inputClassName}
            />
          </Field>
          <Field label="Tax Registration Number">
            <input
              value={taxReg}
              onChange={(e) => setTaxReg(e.target.value)}
              placeholder="GSTIN / EIN / VAT ID"
              className={inputClassName}
            />
          </Field>
          <Field label="Default Tax Rate (%)">
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={defaultRate}
              onChange={(e) => setDefaultRate(e.target.value)}
              className={inputClassName}
            />
          </Field>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save Tax Settings'}
          </Button>
        </form>
      </Card>
    </div>
  );
}

export function InvoiceSettingsPage() {
  const { business, setBusinessState } = useAuth();
  const { notify } = useToast();
  const [saving, setSaving] = useState(false);

  const [prefix, setPrefix] = useState(business?.invoicePrefix || 'INV-');
  const [nextNum, setNextNum] = useState(String(business?.nextInvoiceNumber || 1001));
  const [paymentTerms, setPaymentTerms] = useState(business?.defaultPaymentTerms || 'Net 15');
  const [notes, setNotes] = useState(business?.defaultNotes || '');
  const [terms, setTerms] = useState(business?.defaultTerms || '');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ business: any }>('/business/me', {
        method: 'PATCH',
        body: JSON.stringify({
          invoicePrefix: prefix,
          nextInvoiceNumber: Number(nextNum),
          defaultPaymentTerms: paymentTerms,
          defaultNotes: notes,
          defaultTerms: terms,
        }),
      });
      setBusinessState(res.business);
      notify('Invoice defaults updated', 'success');
    } catch (err: any) {
      notify(err.message || 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172554] dark:text-white">
          Invoice Settings
        </h1>
        <p className="mt-1 text-sm text-[#6B7280] dark:text-slate-400">
          Customize sequential invoice numbering, payment terms, and default footer notes
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Invoice Prefix" required>
              <input
                required
                value={prefix}
                onChange={(e) => setPrefix(e.target.value)}
                className={inputClassName}
              />
            </Field>
            <Field label="Next Invoice Number" required>
              <input
                type="number"
                min="1"
                required
                value={nextNum}
                onChange={(e) => setNextNum(e.target.value)}
                className={inputClassName}
              />
            </Field>
            <Field label="Default Payment Terms">
              <select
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
          <Field label="Default Invoice Notes">
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={textareaClassName}
            />
          </Field>
          <Field label="Default Terms & Conditions">
            <textarea
              rows={3}
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              className={textareaClassName}
            />
          </Field>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save Invoice Settings'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
