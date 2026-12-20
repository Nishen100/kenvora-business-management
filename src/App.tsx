import { useCallback, useEffect, useState } from 'react';
import { AuthPages } from './components/AuthPages';
import { AccountSettingsPage } from './components/AccountSettingsPage';
import { AppShell } from './components/AppShell';
import { BusinessSetupPage } from './components/BusinessSetupPage';
import { CustomersPage } from './components/CustomersPage';
import { DashboardPage } from './components/DashboardPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExpensesPage } from './components/ExpensesPage';
import { InvoicesPage } from './components/InvoicesPage';
import { LandingPage } from './components/LandingPage';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProductsPage } from './components/ProductsPage';
import { QuotationsPage } from './components/QuotationsPage';
import { ReportsPage } from './components/ReportsPage';
import { SubscriptionPage } from './components/SubscriptionPage';
import { AuthProvider, useAuth } from './context/AuthContext';
import { BusinessDataProvider } from './context/BusinessDataContext';
import { AUTH_ROUTES, PROTECTED_ROUTES, type AppRoute } from './types/kenvora';

const VALID_ROUTES: ReadonlySet<string> = new Set<AppRoute>([
  '/',
  '/register',
  '/login',
  '/forgot-password',
  '/setup',
  '/dashboard',
  '/customers',
  '/products',
  '/invoices',
  '/quotations',
  '/expenses',
  '/reports',
  '/subscription',
  '/settings',
]);

function normalizePathname(pathname: string): AppRoute {
  const cleaned = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  if (VALID_ROUTES.has(cleaned)) {
    return cleaned as AppRoute;
  }
  return '/';
}

function KenvoraRouter() {
  const { user, businesses, authReady, loadingWorkspace, workspaceError, reloadWorkspaces } =
    useAuth();

  const [route, setRoute] = useState<AppRoute>(() =>
    normalizePathname(window.location.pathname)
  );

  const navigate = useCallback((nextRoute: AppRoute) => {
    if (window.location.pathname !== nextRoute) {
      window.history.pushState({}, '', nextRoute);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(normalizePathname(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!authReady) return;

    const isProtected = PROTECTED_ROUTES.includes(route);
    const isAuthRoute = AUTH_ROUTES.includes(route);

    if (!user && isProtected) {
      navigate('/login');
      return;
    }

    if (user && isAuthRoute) {
      if (!loadingWorkspace) {
        navigate(businesses.length === 0 ? '/setup' : '/dashboard');
      }
      return;
    }

    if (user && !loadingWorkspace && isProtected && businesses.length === 0 && route !== '/setup') {
      navigate('/setup');
    }
  }, [authReady, user, route, loadingWorkspace, businesses.length, navigate]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="font-display font-bold text-lg text-[#0B1F3A]">KENVORA</div>
          <p className="text-xs text-slate-500">Verifying workspace session...</p>
        </div>
      </div>
    );
  }

  if (route === '/') {
    return <LandingPage onNavigate={navigate} isAuthenticated={Boolean(user)} />;
  }

  if (route === '/login' || route === '/register' || route === '/forgot-password') {
    return <AuthPages mode={route.slice(1) as 'login' | 'register' | 'forgot-password'} onNavigate={navigate} />;
  }

  if (!user) {
    return <AuthPages mode="login" onNavigate={navigate} />;
  }

  if (loadingWorkspace) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="font-display font-bold text-lg text-[#0B1F3A]">KENVORA</div>
          <p className="text-xs text-slate-500">Loading your authorised business workspaces...</p>
        </div>
      </div>
    );
  }

  if (workspaceError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h1 className="font-display text-lg font-bold text-[#0B1F3A]">
            Unable to load business workspace
          </h1>
          <p className="text-sm text-slate-600">{workspaceError}</p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void reloadWorkspaces()}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] rounded-lg"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
            >
              Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (route === '/setup' || businesses.length === 0) {
    return (
      <BusinessSetupPage
        onNavigate={navigate}
        hasExistingBusiness={businesses.length > 0}
      />
    );
  }

  const pageTitles: Record<Exclude<AppRoute, '/' | '/login' | '/register' | '/forgot-password' | '/setup'>, string> = {
    '/dashboard': 'Dashboard',
    '/customers': 'Customers',
    '/products': 'Products & Services',
    '/invoices': 'Invoices',
    '/quotations': 'Quotations',
    '/expenses': 'Expenses',
    '/reports': 'Reports',
    '/subscription': 'Subscription & Billing',
    '/settings': 'Account Settings',
  };

  const currentProtectedRoute = route as keyof typeof pageTitles;

  return (
    <BusinessDataProvider>
      <AppShell
        currentRoute={route}
        onNavigate={navigate}
        pageTitle={pageTitles[currentProtectedRoute] || 'Dashboard'}
      >
        {route === '/dashboard' && <DashboardPage onNavigate={navigate} />}
        {route === '/customers' && <CustomersPage onNavigate={navigate} />}
        {route === '/products' && <ProductsPage />}
        {route === '/quotations' && <QuotationsPage onNavigate={navigate} />}
        {route === '/invoices' && <InvoicesPage onNavigate={navigate} />}
        {route === '/expenses' && <ExpensesPage />}
        {route === '/reports' && <ReportsPage onNavigate={navigate} />}
        {route === '/subscription' && <SubscriptionPage />}
        {route === '/settings' && <AccountSettingsPage onNavigate={navigate} />}
      </AppShell>
    </BusinessDataProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <KenvoraRouter />
        <OfflineIndicator />
      </AuthProvider>
    </ErrorBoundary>
  );
}
