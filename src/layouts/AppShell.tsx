import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  Users,
  Package,
  CreditCard,
  Receipt,
  BarChart3,
  Sparkles,
  Building2,
  UserCircle,
  Percent,
  FileSliders,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Bell,
  HelpCircle,
  Menu,
  X,
  LogOut,
  ChevronDown,
  Plus,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiRequest } from '../services/api';
import { formatMoney } from '../../shared/invoiceMath';
import { Button, Modal } from '../components/ui/Primitives';
import { AstrionBadge } from '../components/AstrionBrand';
import { SmartBillLogo } from '../components/SmartBillLogo';

interface NavGroup {
  label: string;
  items: {
    to: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'MAIN',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/invoices', label: 'Invoices', icon: FileText },
      { to: '/customers', label: 'Customers', icon: Users },
      { to: '/products', label: 'Products & Services', icon: Package },
    ],
  },
  {
    label: 'FINANCE',
    items: [
      { to: '/payments', label: 'Payments', icon: CreditCard },
      { to: '/expenses', label: 'Expenses', icon: Receipt },
      { to: '/reports', label: 'Reports', icon: BarChart3 },
    ],
  },
  {
    label: 'TOOLS',
    items: [{ to: '/ai-assistant', label: 'AI Assistant', icon: Sparkles }],
  },
  {
    label: 'SETTINGS',
    items: [
      { to: '/settings/business', label: 'Business Settings', icon: Building2 },
      { to: '/settings/profile', label: 'Profile Settings', icon: UserCircle },
      { to: '/settings/tax', label: 'Tax Settings', icon: Percent },
      { to: '/settings/invoice', label: 'Invoice Settings', icon: FileSliders },
    ],
  },
];

export default function AppShell() {
  const { user, business, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{ invoices: any[]; customers: any[] } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);

  const [notifOpen, setNotifOpen] = useState(false);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
    setNotifOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!business) return;
    apiRequest<any>('/dashboard/summary?range=year')
      .then((res) => {
        const overdue = (res.recentActivity?.invoices || []).filter(
          (i: any) => i.paymentStatus === 'overdue' || i.paymentStatus === 'unpaid'
        );
        setAlerts(overdue);
      })
      .catch(() => {});
  }, [business, location.pathname]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const [invRes, custRes] = await Promise.all([
          apiRequest<{ items: any[] }>(`/invoices?search=${encodeURIComponent(q)}&limit=4`),
          apiRequest<{ items: any[] }>(`/customers?search=${encodeURIComponent(q)}&limit=4`),
        ]);
        setSearchResults({ invoices: invRes.items, customers: custRes.items });
        setSearchOpen(true);
      } catch {
        // ignore search errors
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleLogout = async () => {
    await logout();
    notify('Signed out of SmartBill AI', 'info');
    navigate('/login');
  };

  const renderNavContent = (isCollapsed: boolean) => (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-[#E5E7EB] dark:border-slate-800 px-4">
        <Link
          to="/dashboard"
          className="flex items-center gap-2.5 overflow-hidden whitespace-nowrap"
        >
          <SmartBillLogo className="h-8 w-8" />
          {!isCollapsed && (
            <div className="min-w-0 leading-tight">
              <span className="block font-display text-base font-bold tracking-tight text-[#172554] dark:text-white">
                SmartBill AI
              </span>
              <span className="block text-[10px] font-medium tracking-wider text-[#6B7280] dark:text-slate-400">
                by ASTRION
              </span>
            </div>
          )}
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:inline-flex rounded-lg p-1.5 text-[#6B7280] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#111827] dark:hover:text-white"
        >
          {isCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden rounded-lg p-1.5 text-[#6B7280] hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav aria-label="Primary Sidebar Navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!isCollapsed && (
              <p className="px-3 mb-1.5 text-[11px] font-semibold tracking-wider text-[#6B7280] dark:text-slate-400">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    title={isCollapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      `group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                        isActive
                          ? 'bg-[#EFF6FF] dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-400'
                          : 'text-[#4B5563] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-[#111827] dark:hover:text-white'
                      } ${isCollapsed ? 'justify-center px-2' : ''}`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {!isCollapsed && (
        <div className="border-t border-[#E5E7EB] dark:border-slate-800 p-3 space-y-2">
          {business && (
            <div className="rounded-lg bg-[#F5F7FB] dark:bg-slate-800/70 p-3">
              <p className="truncate text-xs font-semibold text-[#172554] dark:text-slate-100">
                {business.businessName}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[#6B7280] dark:text-slate-400">
                {business.currency} · {business.taxSettings.taxName} {business.taxSettings.defaultTaxRate}%
              </p>
            </div>
          )}
          <AstrionBadge compact />
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F7FB] dark:bg-slate-950 text-[#111827] dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-slate-900 transition-all duration-200 no-print ${
          collapsed ? 'w-[72px]' : 'w-[248px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderNavContent(collapsed)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[264px] max-w-[85vw] bg-white dark:bg-slate-900 border-r border-[#E5E7EB] dark:border-slate-800 h-full">
            {renderNavContent(false)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-slate-900 px-4 sm:px-6 no-print">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg p-2 text-[#6B7280] hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Live Search */}
            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => searchResults && setSearchOpen(true)}
                placeholder="Search invoices or customers..."
                aria-label="Search invoices or customers"
                className="h-9 w-full rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-[#F5F7FB] dark:bg-slate-950 pl-9 pr-3 text-sm text-[#111827] dark:text-slate-100 placeholder:text-[#6B7280] focus:border-[#2563EB] focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
              />
              {searchOpen && searchResults && (
                <div className="absolute left-0 right-0 top-11 z-40 rounded-xl border border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-slate-900 p-2 shadow-lg">
                  {searchResults.invoices.length === 0 && searchResults.customers.length === 0 ? (
                    <p className="px-3 py-2 text-xs text-[#6B7280]">No matching records found.</p>
                  ) : (
                    <div className="space-y-2">
                      {searchResults.invoices.length > 0 && (
                        <div>
                          <p className="px-2 py-1 text-[11px] font-semibold text-[#6B7280]">Invoices</p>
                          {searchResults.invoices.map((inv) => (
                            <button
                              key={inv.id}
                              type="button"
                              onClick={() => {
                                setSearchOpen(false);
                                setSearchQuery('');
                                navigate(`/invoices/${inv.id}`);
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs hover:bg-[#EFF6FF] dark:hover:bg-slate-800"
                            >
                              <span className="font-mono font-semibold text-[#172554] dark:text-slate-100">
                                {inv.invoiceNumber}
                              </span>
                              <span className="truncate text-[#6B7280] mx-2">
                                {inv.customerSnapshot?.name}
                              </span>
                              <span className="font-mono tabular-nums font-medium">
                                {formatMoney(inv.totalMinor, inv.currency)}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.customers.length > 0 && (
                        <div>
                          <p className="px-2 py-1 text-[11px] font-semibold text-[#6B7280]">Customers</p>
                          {searchResults.customers.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setSearchOpen(false);
                                setSearchQuery('');
                                navigate(`/customers/${c.id}`);
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs hover:bg-[#EFF6FF] dark:hover:bg-slate-800"
                            >
                              <span className="font-medium text-[#111827] dark:text-slate-100">{c.name}</span>
                              <span className="truncate text-[#6B7280]">{c.company || c.email}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden sm:block">
              <Button size="sm" onClick={() => navigate('/invoices/new')}>
                <Plus className="h-3.5 w-3.5" />
                New Invoice
              </Button>
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Invoice alerts and notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] dark:border-slate-700 text-[#4B5563] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Bell className="h-4 w-4" />
                {alerts.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-semibold text-white">
                    {alerts.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-11 z-40 w-80 rounded-xl border border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-lg">
                  <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB] dark:border-slate-800">
                    <p className="text-xs font-semibold text-[#172554] dark:text-slate-100">
                      Receivables Alerts
                    </p>
                    <span className="text-[11px] text-[#6B7280]">{alerts.length} open</span>
                  </div>
                  <div className="mt-2 max-h-64 space-y-1.5 overflow-y-auto">
                    {alerts.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[#6B7280]">
                        All issued invoices are settled.
                      </p>
                    ) : (
                      alerts.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            navigate(`/invoices/${a.id}`);
                          }}
                          className="flex w-full items-center justify-between rounded-lg p-2 text-left hover:bg-[#EFF6FF] dark:hover:bg-slate-800"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#111827] dark:text-slate-100 truncate">
                              {a.invoiceNumber} · {a.customerName}
                            </p>
                            <p className="text-[11px] text-[#6B7280]">
                              Due {a.dueDate} · {a.paymentStatus === 'overdue' ? 'Overdue' : 'Unpaid'}
                            </p>
                          </div>
                          <span className="ml-2 font-mono tabular-nums text-xs font-semibold text-[#DC2626]">
                            {formatMoney(a.balanceMinor, a.currency)}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Help */}
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label="Open help and shortcuts"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] dark:border-slate-700 text-[#4B5563] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            {/* User & Business Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen((o) => !o)}
                aria-label="User and business menu"
                className="flex items-center gap-2 rounded-lg border border-[#E5E7EB] dark:border-slate-700 px-2.5 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-md bg-[#172554] text-[11px] font-bold text-white">
                  {user?.name?.charAt(0).toUpperCase() || 'U'}
                </div>
                <div className="hidden md:block text-left">
                  <p className="max-w-[120px] truncate text-xs font-semibold text-[#111827] dark:text-slate-100 leading-tight">
                    {user?.name}
                  </p>
                  <p className="max-w-[120px] truncate text-[11px] text-[#6B7280] leading-tight">
                    {business?.businessName}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-[#6B7280]" />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 top-11 z-40 w-56 rounded-xl border border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 shadow-lg">
                  <div className="px-3 py-2 border-b border-[#E5E7EB] dark:border-slate-800">
                    <p className="text-xs font-semibold text-[#111827] dark:text-slate-100 truncate">
                      {user?.name}
                    </p>
                    <p className="text-[11px] text-[#6B7280] truncate">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/settings/business')}
                    className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-[#374151] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    Business Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/settings/profile')}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-[#374151] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <UserCircle className="h-3.5 w-3.5" />
                    Profile Settings
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/40"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Help Modal */}
      <Modal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="SmartBill AI Quick Guide"
        subtitle="Workflow tips for invoicing, payments, and financial tracking"
      >
        <div className="space-y-4 text-sm text-[#4B5563] dark:text-slate-300">
          <div>
            <h4 className="font-semibold text-[#172554] dark:text-slate-100">1. Draft vs. Issued Invoices</h4>
            <p className="mt-1 text-xs leading-relaxed">
              Save invoices as Drafts while finalizing scope. Once issued, invoice numbers and totals are locked to preserve financial audit integrity.
            </p>
          </div>
          <div>
            <h4 className="font-semibold text-[#172554] dark:text-slate-100">2. Partial & Full Payments</h4>
            <p className="mt-1 text-xs leading-relaxed">
              Record Cash, UPI, Bank Transfer, or Card settlements against any issued invoice. Remaining balances and Overdue states update automatically.
            </p>
          </div>
          <div>
            <h4 className="font-semibold text-[#172554] dark:text-slate-100">3. Multi-Tenant Isolation & AI</h4>
            <p className="mt-1 text-xs leading-relaxed">
              Your business workspace is isolated by tenant ID. The SmartBill AI Assistant summarizes only your verified business figures and never alters records.
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}
