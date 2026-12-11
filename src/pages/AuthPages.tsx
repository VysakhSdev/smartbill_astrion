import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiRequest } from '../services/api';
import { Button, Card, Field, inputClassName } from '../components/ui/Primitives';
import { SmartBillLogo } from '../components/SmartBillLogo';

export function LoginPage() {
  const { login, loginDemo } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await login(email, password);
      notify('Signed in successfully', 'success');
      navigate(res.business?.onboardingCompleted ? '/dashboard' : '/onboarding');
    } catch (err: any) {
      setError(err.message || 'Invalid credentials');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async (workspace: 'apex' | 'northstar') => {
    setError('');
    setSubmitting(true);
    try {
      await loginDemo(workspace);
      notify(
        workspace === 'apex'
          ? 'Signed into Apex Studio & Advisory (INR)'
          : 'Signed into Northstar Digital LLC (USD)',
        'success'
      );
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Demo sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] dark:bg-slate-950 flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <Link to="/" className="flex items-center justify-center gap-3 mb-8">
          <SmartBillLogo className="h-10 w-10" />
          <div className="leading-tight">
            <span className="block font-display text-xl font-bold text-[#172554] dark:text-white">
              SmartBill AI
            </span>
            <span className="block text-[11px] font-medium tracking-wider text-[#6B7280] dark:text-slate-400">
              by ASTRION · Technology · Creativity · Innovation
            </span>
          </div>
        </Link>

        <Card className="p-6 sm:p-8">
          <h1 className="font-display text-xl font-bold text-[#172554] dark:text-white">
            Sign in to your workspace
          </h1>
          <p className="mt-1 text-xs text-[#6B7280] dark:text-slate-400">
            Access invoices, customer balances, and financial reports.
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/50 px-3.5 py-2.5 text-xs font-medium text-[#DC2626] dark:text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <Field label="Email Address" htmlFor="login-email" required>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className={inputClassName}
              />
            </Field>
            <Field label="Password" htmlFor="login-password" required>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className={inputClassName}
              />
            </Field>

            <div className="flex items-center justify-end">
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-[#2563EB] hover:underline"
              >
                Forgot password?
              </Link>
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="mt-6 border-t border-[#E5E7EB] dark:border-slate-800 pt-5">
            <p className="text-xs font-semibold text-[#172554] dark:text-slate-200 mb-2.5">
              Instant Demo Workspaces (Multi-Tenant Preview)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => handleDemo('apex')}
                disabled={submitting}
              >
                <Building2 className="h-3.5 w-3.5" />
                Apex Studio (INR)
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleDemo('northstar')}
                disabled={submitting}
              >
                <Building2 className="h-3.5 w-3.5" />
                Northstar LLC (USD)
              </Button>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-[#6B7280] dark:text-slate-400">
            New to SmartBill AI?{' '}
            <Link to="/register" className="font-semibold text-[#2563EB] hover:underline">
              Create free account
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register(name, email, password);
      notify('Account created! Complete your business setup.', 'success');
      navigate('/onboarding');
    } catch (err: any) {
      setError(err.message || 'Unable to register account');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] dark:bg-slate-950 flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <Link to="/" className="flex items-center justify-center gap-3 mb-8">
          <SmartBillLogo className="h-10 w-10" />
          <div className="leading-tight">
            <span className="block font-display text-xl font-bold text-[#172554] dark:text-white">
              SmartBill AI
            </span>
            <span className="block text-[11px] font-medium tracking-wider text-[#6B7280] dark:text-slate-400">
              by ASTRION · Technology · Creativity · Innovation
            </span>
          </div>
        </Link>

        <Card className="p-6 sm:p-8">
          <h1 className="font-display text-xl font-bold text-[#172554] dark:text-white">
            Create your free account
          </h1>
          <p className="mt-1 text-xs text-[#6B7280] dark:text-slate-400">
            Set up an isolated business workspace in under two minutes.
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/50 px-3.5 py-2.5 text-xs font-medium text-[#DC2626] dark:text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <Field label="Full Name" htmlFor="reg-name" required>
              <input
                id="reg-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ananya Sharma"
                className={inputClassName}
              />
            </Field>
            <Field label="Work Email" htmlFor="reg-email" required>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@business.com"
                className={inputClassName}
              />
            </Field>
            <Field
              label="Password"
              htmlFor="reg-password"
              hint="Minimum 8 characters with at least one letter and one number."
              required
            >
              <input
                id="reg-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                className={inputClassName}
              />
            </Field>

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Creating account...' : 'Continue to Business Setup'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-[#6B7280] dark:text-slate-400">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-[#2563EB] hover:underline">
              Sign in
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const { notify } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [loading, setLoading] = useState(false);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiRequest<{ sent: boolean; previewResetToken?: string }>(
        '/auth/forgot-password',
        { method: 'POST', body: JSON.stringify({ email }) }
      );
      if (res.previewResetToken) {
        setToken(res.previewResetToken);
      }
      notify('Reset instructions issued', 'success');
      setStep('reset');
    } catch (err: any) {
      notify(err.message || 'Failed to issue reset token', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password: newPassword }),
      });
      notify('Password updated! Please sign in.', 'success');
      navigate('/login');
    } catch (err: any) {
      notify(err.message || 'Reset failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] dark:bg-slate-950 flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <Link to="/" className="flex items-center justify-center gap-3 mb-8">
          <SmartBillLogo className="h-10 w-10" />
          <div className="leading-tight">
            <span className="block font-display text-xl font-bold text-[#172554] dark:text-white">
              SmartBill AI
            </span>
            <span className="block text-[11px] font-medium tracking-wider text-[#6B7280] dark:text-slate-400">
              by ASTRION · Technology · Creativity · Innovation
            </span>
          </div>
        </Link>
        <Card className="p-6 sm:p-8">
          <h1 className="font-display text-xl font-bold text-[#172554] dark:text-white">
            Reset your password
          </h1>
          <p className="mt-1 text-xs text-[#6B7280] dark:text-slate-400">
            {step === 'request'
              ? 'Enter your account email to receive a password reset token.'
              : 'Enter the reset token and choose a new password.'}
          </p>

          {step === 'request' ? (
            <form onSubmit={handleRequest} className="mt-5 space-y-4">
              <Field label="Account Email" htmlFor="fp-email" required>
                <input
                  id="fp-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputClassName}
                />
              </Field>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Sending...' : 'Request Reset Token'}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleReset} className="mt-5 space-y-4">
              <Field label="Reset Token" htmlFor="fp-token" required>
                <input
                  id="fp-token"
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  className={inputClassName}
                />
              </Field>
              <Field label="New Password" htmlFor="fp-pass" required>
                <input
                  id="fp-pass"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={inputClassName}
                />
              </Field>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Updating...' : 'Update Password'}
              </Button>
            </form>
          )}

          <p className="mt-5 text-center text-xs">
            <Link to="/login" className="text-[#2563EB] hover:underline">
              Back to Sign In
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
