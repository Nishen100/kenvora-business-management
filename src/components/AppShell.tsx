import React, { useState } from 'react';
import {
  BarChart3,
  Building2,
  ChevronDown,
  CreditCard,
  FileCheck,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Plus,
  Receipt,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { formatFirebaseAuthError, useAuth } from '../context/AuthContext';
import type { AppRoute } from '../types/kenvora';
import { BrandMark } from './BrandMark';
import { PWAInstallButton } from './PWAInstallButton';

interface AppShellProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  pageTitle: string;
  children: React.ReactNode;
}

interface NavItem {
  route: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: ReadonlyArray<NavItem> = [
  { route: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { route: '/customers', label: 'Customers', icon: Users },
  { route: '/products', label: 'Products & Services', icon: Package },
  { route: '/quotations', label: 'Quotations', icon: FileCheck },
  { route: '/invoices', label: 'Invoices', icon: FileText },
  { route: '/expenses', label: 'Expenses', icon: Receipt },
  { route: '/reports', label: 'Reports', icon: BarChart3 },
  { route: '/subscription', label: 'Subscription', icon: CreditCard },
  { route: '/settings', label: 'Account Settings', icon: Settings },
];

export function AppShell({
  currentRoute,
  onNavigate,
  pageTitle,
  children,
}: AppShellProps) {
  const {
    user,
    userProfile,
    businesses,
    activeBusiness,
    switchActiveBusiness,
    resendVerificationEmail,
    refreshAuthUser,
    logout,
  } = useAuth();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [sendingVerify, setSendingVerify] = useState(false);

  const handleNavigate = (route: AppRoute) => {
    setMobileMenuOpen(false);
    setSwitcherOpen(false);
    onNavigate(route);
  };

  const handleResendVerification = async () => {
    setSendingVerify(true);
    setVerifyMessage(null);
    try {
      await resendVerificationEmail();
      setVerifyMessage('Verification email sent. Please check your inbox and click Refresh status.');
    } catch (err) {
      setVerifyMessage(formatFirebaseAuthError(err));
    } finally {
      setSendingVerify(false);
    }
  };

  const handleRefreshVerified = async () => {
    const verified = await refreshAuthUser();
    setVerifyMessage(
      verified
        ? 'Email address verified.'
        : 'Email not verified yet. Please click the link sent to your inbox.'
    );
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0B1F3A] text-white">
      <div className="h-[72px] px-5 flex items-center justify-between border-b border-white/10">
        <button
          type="button"
          onClick={() => handleNavigate('/dashboard')}
          className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400 rounded"
        >
          <BrandMark variant="light" size="sm" />
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-300 hover:text-white rounded"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Active Business Switcher */}
      <div className="p-4 border-b border-white/10 relative">
        <div className="text-[11px] font-medium text-slate-400 mb-1.5">
          Active business workspace
        </div>
        <button
          type="button"
          onClick={() => setSwitcherOpen((prev) => !prev)}
          aria-expanded={switcherOpen}
          className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-[#122E54] hover:bg-[#1B4173] transition-colors text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Building2 className="w-4 h-4 text-teal-400 shrink-0" />
            <span className="text-sm font-medium text-white truncate">
              {activeBusiness ? activeBusiness.name : 'Select Business'}
            </span>
          </div>
          <ChevronDown className="w-4 h-4 text-slate-300 shrink-0" />
        </button>

        {switcherOpen && (
          <div className="mt-2 rounded-lg bg-[#061326] border border-white/15 overflow-hidden">
            <div className="max-h-48 overflow-y-auto divide-y divide-white/10">
              {businesses.map((biz) => {
                const isSelected = biz.businessId === activeBusiness?.businessId;
                return (
                  <button
                    key={biz.businessId}
                    type="button"
                    onClick={() => {
                      void switchActiveBusiness(biz.businessId);
                      setSwitcherOpen(false);
                    }}
                    className={`w-full px-3 py-2.5 text-left text-xs transition-colors flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-teal-600/20 text-teal-300 font-semibold'
                        : 'text-slate-200 hover:bg-white/5'
                    }`}
                  >
                    <span className="truncate">{biz.name}</span>
                    {isSelected && <span className="text-[11px] shrink-0">Active</span>}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => handleNavigate('/setup')}
              className="w-full px-3 py-2.5 text-left text-xs font-medium text-teal-300 hover:bg-white/5 border-t border-white/15 flex items-center gap-2"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Add new business</span>
            </button>
          </div>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = currentRoute === item.route;
          return (
            <button
              key={item.route}
              type="button"
              onClick={() => handleNavigate(item.route)}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-colors text-left ${
                isActive
                  ? 'bg-teal-600 text-white font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-white/5 font-medium'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Account Footer */}
      <div className="p-4 border-t border-white/10">
        <div className="mb-3 min-w-0">
          <div className="text-sm font-medium text-white truncate">
            {userProfile?.fullName || user?.displayName || 'Account Holder'}
          </div>
          <div className="text-xs text-slate-400 truncate">{user?.email}</div>
        </div>
        <button
          type="button"
          onClick={() => void logout().then(() => onNavigate('/'))}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen print:hidden">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex print:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-[#0B1F3A] rounded-lg"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-xs text-slate-500 truncate">
                Kenvora / {activeBusiness ? activeBusiness.name : 'Workspace'} / {pageTitle}
              </div>
              <h1 className="font-display font-bold text-base sm:text-lg text-[#0B1F3A] truncate">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => handleNavigate('/setup')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1F3A] border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Business</span>
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('/settings')}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#122E54] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Settings
            </button>
          </div>
        </header>

        {/* Non-blocking email verification bar */}
        {user && !user.emailVerified && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900 print:hidden">
            <div>
              <span className="font-semibold">Verify your email address:</span>{' '}
              {verifyMessage ||
                `Please verify ${user.email} using the link sent to your inbox to secure account recovery.`}
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                disabled={sendingVerify}
                onClick={() => void handleResendVerification()}
                className="font-semibold underline hover:text-amber-950 disabled:opacity-60 whitespace-nowrap"
              >
                {sendingVerify ? 'Sending...' : 'Resend email'}
              </button>
              <button
                type="button"
                onClick={() => void handleRefreshVerified()}
                className="font-semibold underline hover:text-amber-950 whitespace-nowrap"
              >
                Refresh status
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
