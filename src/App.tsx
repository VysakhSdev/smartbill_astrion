import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import AppShell from './layouts/AppShell';
import LandingPage from './pages/LandingPage';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/AuthPages';
import OnboardingWizard from './pages/OnboardingWizard';
import DashboardPage from './pages/DashboardPage';
import { CustomerDetailPage, CustomersListPage } from './pages/CustomersPages';
import ProductsPage from './pages/ProductsPage';
import InvoicesListPage from './pages/InvoicesListPage';
import InvoiceEditorPage from './pages/InvoiceEditorPage';
import InvoiceDetailPage from './pages/InvoiceDetailPage';
import SharedInvoicePage from './pages/SharedInvoicePage';
import PaymentsPage from './pages/PaymentsPage';
import ExpensesPage from './pages/ExpensesPage';
import ReportsPage from './pages/ReportsPage';
import AIAssistantPage from './pages/AIAssistantPage';
import {
  BusinessSettingsPage,
  InvoiceSettingsPage,
  ProfileSettingsPage,
  TaxSettingsPage,
} from './pages/SettingsPages';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, business, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F7FB] flex items-center justify-center text-sm text-[#6B7280]">
        Loading SmartBill AI workspace...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (!business || !business.onboardingCompleted) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}

function OnboardingRoute({ children }: { children: React.ReactNode }) {
  const { user, business, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (business?.onboardingCompleted) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function PublicEntry() {
  const { user, business, loading } = useAuth();
  if (loading) return <LandingPage />;
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1' && user && business?.onboardingCompleted) {
    return <Navigate to="/dashboard" replace />;
  }
  return <LandingPage />;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F7FB] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl border border-[#E5E7EB] bg-white p-6 text-center space-y-3">
            <h1 className="font-display text-lg font-bold text-[#172554]">
              Something went wrong
            </h1>
            <p className="text-sm text-[#6B7280]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<PublicEntry />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/shared/invoice/:token" element={<SharedInvoicePage />} />

              {/* Onboarding */}
              <Route
                path="/onboarding"
                element={
                  <OnboardingRoute>
                    <OnboardingWizard />
                  </OnboardingRoute>
                }
              />

              {/* Authenticated Business Workspace */}
              <Route
                element={
                  <ProtectedRoute>
                    <AppShell />
                  </ProtectedRoute>
                }
              >
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/invoices" element={<InvoicesListPage />} />
                <Route path="/invoices/new" element={<InvoiceEditorPage />} />
                <Route path="/invoices/:id/edit" element={<InvoiceEditorPage />} />
                <Route path="/invoices/:id" element={<InvoiceDetailPage />} />
                <Route path="/customers" element={<CustomersListPage />} />
                <Route path="/customers/:id" element={<CustomerDetailPage />} />
                <Route path="/products" element={<ProductsPage />} />
                <Route path="/payments" element={<PaymentsPage />} />
                <Route path="/expenses" element={<ExpensesPage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/ai-assistant" element={<AIAssistantPage />} />
                <Route path="/settings" element={<Navigate to="/settings/business" replace />} />
                <Route path="/settings/business" element={<BusinessSettingsPage />} />
                <Route path="/settings/profile" element={<ProfileSettingsPage />} />
                <Route path="/settings/tax" element={<TaxSettingsPage />} />
                <Route path="/settings/invoice" element={<InvoiceSettingsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </AppErrorBoundary>
  );
}
