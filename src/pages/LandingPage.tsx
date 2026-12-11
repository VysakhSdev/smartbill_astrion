import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronDown,
  FileText,
  CreditCard,
  BarChart3,
  Sparkles,
  ShieldCheck,
  Globe2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { Button, Card } from '../components/ui/Primitives';
import { SmartBillLogo } from '../components/SmartBillLogo';

const FAQS = [
  {
    q: 'Is SmartBill AI really completely free?',
    a: 'Yes. Every feature—including unlimited invoices, customers, products, PDF exports, partial payment tracking, financial reports, and AI assistance—is 100% free with no paid tiers, subscriptions, or monthly caps.',
  },
  {
    q: 'Does SmartBill AI support currencies and taxes outside India?',
    a: 'Yes. Configure INR (GST), USD (Sales Tax), EUR/GBP (VAT), JPY, AED, or other regional currencies and custom tax names during onboarding or in Tax Settings.',
  },
  {
    q: 'Can I record partial payments against an invoice?',
    a: 'Yes. You can log multiple partial payments across Cash, UPI, Bank Transfer, or Card. SmartBill AI automatically computes the remaining balance and updates status from Unpaid to Partial to Paid.',
  },
  {
    q: 'How is my business data kept private from other workspaces?',
    a: 'Every customer, product, invoice, payment, expense, and AI summary is strictly isolated by your authenticated business workspace on the backend.',
  },
  {
    q: 'Can the AI Assistant modify my invoices or financial numbers?',
    a: 'No. SmartBill AI operates strictly in read-only mode over your verified figures to draft descriptions, payment reminders, and management summaries.',
  },
];

export default function LandingPage() {
  const { user, loginDemo } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [demoLoading, setDemoLoading] = useState(false);

  const handleDemoLaunch = async () => {
    setDemoLoading(true);
    try {
      await loginDemo('apex');
      notify('Opened Apex Studio & Advisory demo workspace', 'success');
      navigate('/dashboard');
    } catch (err: any) {
      notify(err.message || 'Unable to open demo workspace', 'error');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] text-[#111827]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-6">
          <Link
            to="/"
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <SmartBillLogo className="h-8 w-8" />
            <span className="font-display text-lg font-bold tracking-tight text-[#172554]">
              SmartBill AI
            </span>
            <span className="hidden sm:inline text-xs font-medium text-[#6B7280]">
              by ASTRION
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4B5563]">
            <a href="#features" className="hover:text-[#172554] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#172554] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#pricing" className="hover:text-[#172554] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              100% Free
            </a>
            <a href="#faq" className="hover:text-[#172554] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={user ? '/dashboard' : '/register'}
              className="inline-flex h-9 items-center justify-center rounded-lg bg-[#2563EB] px-4 text-xs font-semibold text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Open Workspace' : 'Get Started Free'}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-[1200px] px-6 pt-14 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-semibold tracking-wide text-[#2563EB]">
              Smart Invoicing · Smarter Business · Powered by ASTRION
            </p>
            <h1 className="mt-3 font-display text-[clamp(2.25rem,4vw,3.4rem)] font-bold leading-[1.1] tracking-tight text-[#172554] [text-wrap:balance]">
              Manage Your Business. Simplify Your Billing.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#4B5563]">
              Create professional invoices, track payments, manage expenses and grow your business with SmartBill AI. Built for small shops, consultants, agencies, and modern service teams worldwide.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button size="lg" onClick={() => navigate(user ? '/dashboard' : '/register')}>
                Get Started Free
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={handleDemoLaunch}
                disabled={demoLoading}
              >
                {demoLoading ? 'Opening Demo...' : 'Explore Live Workspace'}
              </Button>
              {!user && (
                <Link
                  to="/login"
                  className="px-3 py-2 text-sm font-medium text-[#172554] hover:text-[#2563EB] whitespace-nowrap"
                >
                  Sign In
                </Link>
              )}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6B7280]">
              <span className="whitespace-nowrap">Multi-currency minor-unit math</span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">PDFKit printable invoices</span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">Isolated business workspaces</span>
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            <div className="w-full overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
              <img
                src="/src/assets/images/hero_fintech_workspace_1796282217523.jpg"
                alt="Bright modern small business office desk with laptop and printed invoice"
                referrerPolicy="no-referrer"
                className="h-72 w-full object-cover lg:h-full"
              />
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Proof Strip */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Currencies Supported', value: 'INR · USD · EUR · GBP+' },
            { label: 'Invoice Numbering', value: 'Atomic & Conflict-Free' },
            { label: 'Payment Tracking', value: 'Partial · Full · Overdue' },
            { label: 'AI Summaries', value: 'Read-Only Verified Data' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-[#E5E7EB] bg-white px-5 py-4"
            >
              <p className="text-xs text-[#6B7280]">{stat.label}</p>
              <p className="mt-1 font-display text-sm font-bold text-[#172554]">{stat.value}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Product Dashboard Preview */}
      <section className="border-y border-[#E5E7EB] bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-[1200px] px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#172554]">
              One workspace for invoicing, receivables, and operating cashflow
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#6B7280]">
              Separate what you billed from what you actually collected, monitor overdue accounts at a glance, and download PDF invoices without switching tools.
            </p>
          </div>

          <div className="mt-10 rounded-2xl border border-[#E5E7EB] bg-[#F5F7FB] p-4 sm:p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="p-5">
                <p className="text-xs text-[#6B7280]">Total Invoiced</p>
                <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#172554]">₹2,69,340.00</p>
                <p className="mt-1 text-xs text-[#6B7280]">5 issued invoices</p>
              </Card>
              <Card className="p-5">
                <p className="text-xs text-[#6B7280]">Amount Collected</p>
                <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#16A34A]">₹1,86,610.00</p>
                <p className="mt-1 text-xs text-[#6B7280]">Settled via NEFT & UPI</p>
              </Card>
              <Card className="p-5">
                <p className="text-xs text-[#6B7280]">Outstanding Receivables</p>
                <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#D97706]">₹82,730.00</p>
                <p className="mt-1 text-xs text-[#6B7280]">Awaiting customer payment</p>
              </Card>
              <Card className="p-5">
                <p className="text-xs text-[#6B7280]">Overdue Balance</p>
                <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#DC2626]">₹52,000.00</p>
                <p className="mt-1 text-xs text-[#6B7280]">Ready for polite reminder</p>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Key Features (Asymmetric Bento Grid) */}
      <section id="features" className="mx-auto max-w-[1200px] px-6 py-16 lg:py-20">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#172554]">
            Engineered for accuracy from quote to settlement
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#6B7280]">
            Every calculation runs in integer currency minor units on the server, preserving historical customer and tax snapshots on issued documents.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
          <Card className="md:col-span-2 p-6">
            <FileText className="h-5 w-5 text-[#2563EB]" />
            <h3 className="mt-4 font-display text-lg font-bold text-[#172554]">
              Split-Screen Invoice Studio & PDFKit Export
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">
              Edit line items, discounts, and regional tax rates on the left while watching your printable invoice update live on the right. Issue with concurrency-safe sequential numbers and download multi-page PDFs instantly.
            </p>
          </Card>

          <Card className="p-6">
            <CreditCard className="h-5 w-5 text-[#2563EB]" />
            <h3 className="mt-4 font-display text-lg font-bold text-[#172554]">
              Partial & Full Payments
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">
              Track Cash, UPI, Bank Transfer, and Card settlements with automatic balance reconciliation and duplicate submission protection.
            </p>
          </Card>

          <Card className="p-6">
            <BarChart3 className="h-5 w-5 text-[#2563EB]" />
            <h3 className="mt-4 font-display text-lg font-bold text-[#172554]">
              Expenses & CSV Reports
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">
              Categorize Rent, Software, Payroll, and Utility costs alongside revenue reports and one-click CSV exports.
            </p>
          </Card>

          <Card className="p-6">
            <Sparkles className="h-5 w-5 text-[#2563EB]" />
            <h3 className="mt-4 font-display text-lg font-bold text-[#172554]">
              SmartBill AI Assistant
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">
              Draft polished line-item scopes, customer payment reminders, and monthly performance summaries grounded strictly in your real metrics.
            </p>
          </Card>

          <Card className="p-6">
            <ShieldCheck className="h-5 w-5 text-[#2563EB]" />
            <h3 className="mt-4 font-display text-lg font-bold text-[#172554]">
              Multi-Tenant Security
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">
              Every API route resolves your authorized business workspace from your signed session, keeping customer and invoice data isolated.
            </p>
          </Card>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-y border-[#E5E7EB] bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-[1200px] px-6">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#172554]">
            From setup to your first paid invoice in minutes
          </h2>
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                num: '01. Configure Your Workspace',
                body: 'Set your business details, country, currency (INR, USD, EUR, GBP, and more), regional tax rate, and invoice numbering prefix.',
              },
              {
                num: '02. Add Customers & Catalog',
                body: 'Store customer billing addresses and tax IDs alongside reusable products or services priced in exact minor units.',
              },
              {
                num: '03. Issue, Share & Reconcile',
                body: 'Issue invoices, share secure public invoice links or PDFs, record partial or full payments, and review monthly cashflow.',
              },
            ].map((step) => (
              <div key={step.num} className="border-t border-[#E5E7EB] pt-5">
                <h3 className="font-display text-base font-bold text-[#172554]">{step.num}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Customer Proof / Attributable Testimonials */}
      <section className="mx-auto max-w-[1200px] px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="p-6 flex items-start gap-4">
            <img
              src="/src/assets/images/avatar_founder_india_1796282218864.jpg"
              alt="Meera Kulkarni, Founder of Kulkarni Design Studio"
              referrerPolicy="no-referrer"
              className="h-14 w-14 rounded-xl object-cover shrink-0 border border-[#E5E7EB]"
            />
            <div>
              <p className="text-sm leading-relaxed text-[#374151]">
                "Moving from spreadsheets to SmartBill AI cut our monthly GST invoicing time by 70% and eliminated duplicate invoice numbers across our retainers."
              </p>
              <p className="mt-3 text-xs font-semibold text-[#172554]">
                Meera Kulkarni · Founder, Kulkarni Design Studio (Mumbai)
              </p>
            </div>
          </Card>

          <Card className="p-6 flex items-start gap-4">
            <img
              src="/src/assets/images/avatar_founder_agency_1796282219278.jpg"
              alt="Elena Lindqvist, Managing Partner at Lindqvist Advisory"
              referrerPolicy="no-referrer"
              className="h-14 w-14 rounded-xl object-cover shrink-0 border border-[#E5E7EB]"
            />
            <div>
              <p className="text-sm leading-relaxed text-[#374151]">
                "Having split-screen invoice previews, partial milestone tracking, and clear EUR/USD support in one lightweight tool transformed how we collect receivables."
              </p>
              <p className="mt-3 text-xs font-semibold text-[#172554]">
                Elena Lindqvist · Managing Partner, Lindqvist Advisory (Berlin)
              </p>
            </div>
          </Card>
        </div>
      </section>

      {/* 100% Free Forever */}
      <section id="pricing" className="border-y border-[#E5E7EB] bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-[1200px] px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#172554]">
              100% Free Forever. Zero paid plans.
            </h2>
            <p className="mt-2 text-sm text-[#6B7280]">
              Every SmartBill AI capability is included completely free for every business—no credit card, no subscriptions, and no invoice caps.
            </p>
          </div>

          <Card className="mt-10 p-6 sm:p-8 border-[#2563EB]/40">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#2563EB]">
                  All-Inclusive Free Access
                </p>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="font-mono tabular-nums text-4xl font-bold text-[#172554]">
                    ₹0 / $0
                  </span>
                  <span className="text-xs font-medium text-[#6B7280]">forever for all users</span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-[#6B7280]">
                  Built for small shops, freelancers, consultants, and growing teams. Create your workspace with full access from day one.
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Button size="lg" onClick={() => navigate(user ? '/dashboard' : '/register')}>
                    {user ? 'Open Free Workspace' : 'Get Started Free'}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="lg:col-span-7 border-t lg:border-t-0 lg:border-l border-[#E5E7EB] pt-6 lg:pt-0 lg:pl-8">
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {[
                    'Unlimited invoices & sequential numbering',
                    'Unlimited customers & product catalog',
                    'Split-screen editor & PDFKit exports',
                    'Partial & full payment reconciliation',
                    'Expense tracking & CSV financial reports',
                    'Multi-currency & GST / VAT / Sales Tax',
                    'Unlimited AI summaries & reminders',
                    'Isolated multi-tenant business workspace',
                  ].map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-sm text-[#374151]">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-[900px] px-6 py-16 lg:py-20">
        <h2 className="font-display text-2xl font-bold tracking-tight text-[#172554]">
          Frequently asked questions
        </h2>
        <div className="mt-8 divide-y divide-[#E5E7EB] border-y border-[#E5E7EB] bg-white rounded-xl px-6">
          {FAQS.map((item, idx) => (
            <div key={item.q} className="py-4">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                aria-expanded={openFaq === idx}
                className="flex w-full items-center justify-between gap-4 text-left font-medium text-[#172554]"
              >
                <span className="text-sm font-semibold">{item.q}</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#6B7280] transition-transform ${
                    openFaq === idx ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openFaq === idx && (
                <p className="mt-2.5 text-sm leading-relaxed text-[#6B7280]">{item.a}</p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-[1200px] px-6 pb-16 pt-4">
        <div className="rounded-2xl bg-[#172554] px-6 py-12 text-center text-white sm:px-12">
          <Globe2 className="mx-auto h-7 w-7 text-[#93C5FD]" />
          <h2 className="mt-4 font-display text-2xl sm:text-3xl font-bold text-white">
            Ready to bring financial clarity to your business?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-[#E0E7FF]">
            Create your isolated business workspace in two minutes or explore the pre-populated demo immediately.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Button size="lg" onClick={() => navigate('/register')}>
              Get Started Free
            </Button>
            <button
              type="button"
              onClick={handleDemoLaunch}
              disabled={demoLoading}
              className="inline-flex h-11 items-center justify-center rounded-lg border border-white/30 bg-white/10 px-5 text-sm font-medium text-white hover:bg-white/20 transition-colors cursor-pointer disabled:opacity-50"
            >
              {demoLoading ? 'Opening Demo...' : 'Open Live Demo'}
            </button>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E5E7EB] bg-white py-8">
        <div className="mx-auto flex max-w-[1200px] flex-col sm:flex-row items-center justify-between gap-4 px-6 text-xs text-[#6B7280]">
          <div className="flex items-center gap-2.5">
            <SmartBillLogo className="h-7 w-7" />
            <p className="font-semibold text-[#172554]">
              SmartBill AI · by ASTRION <span className="font-normal text-[#6B7280]">(Technology · Creativity · Innovation)</span>
            </p>
          </div>
          <div className="flex items-center gap-6">
            <a href="#features" className="hover:text-[#172554]">Features</a>
            <a href="#pricing" className="hover:text-[#172554]">100% Free</a>
            <Link to="/login" className="hover:text-[#172554]">Sign In</Link>
            <Link to="/register" className="hover:text-[#172554]">Register</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
