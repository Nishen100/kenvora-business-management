import { useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import {
  SUBSCRIPTION_PLANS,
  type AppRoute,
  type BillingInterval,
} from '../types/kenvora';
import { BrandMark } from './BrandMark';
import { PWAInstallButton } from './PWAInstallButton';

interface LandingPageProps {
  onNavigate: (route: AppRoute) => void;
  isAuthenticated: boolean;
}

function ImageSlot({
  src,
  alt,
  fallbackTitle,
  className,
}: {
  src: string;
  alt: string;
  fallbackTitle: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`bg-gradient-to-br from-[#0B1F3A] via-[#122E54] to-[#0D9488] flex flex-col items-center justify-center p-8 text-white ${className || ''}`}
      >
        <Building2 className="w-8 h-8 text-teal-300 mb-3" />
        <span className="font-display font-semibold text-base text-center">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function LandingPage({ onNavigate, isAuthenticated }: LandingPageProps) {
  const [billingInterval, setBillingInterval] = useState<BillingInterval>('monthly');

  const formatPlanPrice = (amountUsd: number) =>
    `$${amountUsd.toLocaleString('en-US', {
      minimumFractionDigits: amountUsd === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })}`;

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-[72px] flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 rounded"
            aria-label="Kenvora home"
          >
            <BrandMark variant="dark" size="md" />
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#overview"
              className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#capabilities"
              className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#security"
              className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0"
            >
              Security
            </a>
            <a
              href="#plans"
              className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0"
            >
              Plans
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => onNavigate(isAuthenticated ? '/dashboard' : '/register')}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] hover:bg-[#122E54] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
            >
              {isAuthenticated ? 'Open Workspace' : 'Get Started'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section id="overview" className="border-b border-slate-200 bg-white">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-between">
                <div>
                  <p className="text-sm font-medium text-teal-700 mb-3">
                    Multi-Business Operations Platform · Tax &amp; Billing Ready
                  </p>
                  <h1
                    className="font-display font-bold text-[#0B1F3A] tracking-tight leading-[1.08] mb-5"
                    style={{
                      fontSize: 'clamp(2.25rem, 4vw, 3.5rem)',
                      textWrap: 'balance',
                    }}
                  >
                    Your business. Your control.
                  </h1>
                  <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl mb-8">
                    Kenvora gives business owners and operators a secure, dedicated workspace
                    for each company they run—isolating financial records, team access, and
                    operational workflows across retail, trades, and professional services.
                  </p>

                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => onNavigate(isAuthenticated ? '/dashboard' : '/register')}
                      className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                    >
                      <span>{isAuthenticated ? 'Go to Dashboard' : 'Create Business Account'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    {!isAuthenticated && (
                      <button
                        type="button"
                        onClick={() => onNavigate('/login')}
                        className="px-5 py-3 text-sm font-semibold text-[#0B1F3A] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                      >
                        Sign In
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-10 pt-6 border-t border-slate-200 grid grid-cols-3 gap-6">
                  <div>
                    <div className="font-mono text-lg font-semibold text-[#0B1F3A] tabular-nums">
                      100%
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Tenant-isolated by businessId
                    </div>
                  </div>
                  <div>
                    <div className="font-mono text-lg font-semibold text-[#0B1F3A] tabular-nums">
                      ZAR
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Built for every industry
                    </div>
                  </div>
                  <div>
                    <div className="font-mono text-lg font-semibold text-[#0B1F3A] tabular-nums">
                      Multi-Entity
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Mobile &amp; desktop ready
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="h-full min-h-[280px] sm:min-h-[360px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                  <ImageSlot
                    src="/src/assets/images/hero_kenvora_workspace_1797528276775.jpg"
                    alt="Business owner managing company operations in a modern sunlit workspace"
                    fallbackTitle="Kenvora Business Operations"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities & Industry Fit */}
        <section id="capabilities" className="bg-slate-50 border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-20">
            <div className="max-w-2xl mb-12">
              <p className="text-sm font-medium text-teal-700 mb-2">
                01. Structured Operations
              </p>
              <h2
                className="font-display font-bold text-[#0B1F3A] tracking-tight text-2xl sm:text-3xl mb-3"
                style={{ textWrap: 'balance' }}
              >
                Built for every business sector and operating model
              </h2>
              <p className="text-slate-600 text-base leading-relaxed">
                Manage customers, catalogues, VAT-compliant quotations, invoices, operating
                expenses, and live financial reporting from one isolated workspace per company.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Primary Bento Card */}
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                <div className="aspect-[4/3] sm:aspect-[16/9] w-full overflow-hidden bg-slate-100">
                  <ImageSlot
                    src="/src/assets/images/feature_retail_sa_1797528277654.jpg"
                    alt="Retail business owner reviewing invoices on a tablet"
                    fallbackTitle="Retail & Trade Ready"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-display font-semibold text-xl text-[#0B1F3A] mb-2">
                      Dedicated workspace per registered business
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed mb-5">
                      Manage one trading entity or switch between multiple companies from a single
                      authenticated account. Each workspace stores its own registration, tax &amp;
                      VAT profile, business address, and isolated operational records.
                    </p>
                  </div>
                  <div className="text-xs text-slate-500 pt-4 border-t border-slate-100">
                    Live Modules: Customers, Products &amp; Services, Quotations, Invoices,
                    Expenses, Reports &amp; Multi-Business Switching
                  </div>
                </div>
              </div>

              {/* Secondary Bento Column */}
              <div className="lg:col-span-5 flex flex-col gap-6">
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                    <ImageSlot
                      src="/src/assets/images/feature_services_sa_1797528275725.jpg"
                      alt="Services team reviewing client quotations together"
                      fallbackTitle="Services & Consulting"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-6">
                    <h3 className="font-display font-semibold text-lg text-[#0B1F3A] mb-2">
                      Quote-to-invoice &amp; VAT control
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Convert accepted client quotations directly into tax invoices, track
                      outstanding receivables, log deductible expenses, and export tax &amp; VAT
                      summaries with zero manual re-entry.
                    </p>
                  </div>
                </div>

                <div className="bg-[#0B1F3A] text-white rounded-xl p-6 sm:p-7 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-display font-semibold text-lg mb-2">
                      Designed for mobile &amp; desktop teams
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      Check figures from a client site on your phone or configure company tax
                      details from your office desktop with consistent controls.
                    </p>
                  </div>
                  <div className="mt-5 pt-4 border-t border-white/15 flex items-center justify-between text-xs text-teal-300">
                    <span>Responsive web application</span>
                    <span>Firebase Spark Free Tier</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Security Architecture Section */}
        <section id="security" className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-5">
                <p className="text-sm font-medium text-teal-700 mb-2">
                  02. Security Architecture
                </p>
                <h2
                  className="font-display font-bold text-[#0B1F3A] tracking-tight text-2xl sm:text-3xl mb-4"
                  style={{ textWrap: 'balance' }}
                >
                  Server-enforced multi-tenant isolation
                </h2>
                <p className="text-slate-600 text-base leading-relaxed">
                  Kenvora never relies on browser filtering alone. Every Firestore collection is
                  bound by strict security rules that verify authentication, ownership, and
                  business membership on every request.
                </p>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="border border-slate-200 rounded-xl p-6">
                  <ShieldCheck className="w-5 h-5 text-teal-600 mb-3" />
                  <h3 className="font-display font-semibold text-base text-[#0B1F3A] mb-1.5">
                    Business-scoped records
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Every company record carries an immutable businessId verified against your
                    authorised workspace membership before read or write access is granted.
                  </p>
                </div>

                <div className="border border-slate-200 rounded-xl p-6">
                  <Lock className="w-5 h-5 text-teal-600 mb-3" />
                  <h3 className="font-display font-semibold text-base text-[#0B1F3A] mb-1.5">
                    Protected permissions &amp; billing
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Users cannot modify their own subscription status, trial state, or elevated
                    permissions. Passwords are handled strictly by Firebase Authentication.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Plans Section */}
        <section id="plans" className="bg-slate-50">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-20">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-teal-700 mb-2">
                  03. Commercial Readiness
                </p>
                <h2
                  className="font-display font-bold text-[#0B1F3A] tracking-tight text-2xl sm:text-3xl mb-3"
                  style={{ textWrap: 'balance' }}
                >
                  Plans built for businesses at every stage
                </h2>
                <p className="text-slate-600 text-base">
                  Start immediately on <span className="font-medium text-[#0B1F3A]">Free Trial</span> on the
                  Firebase Spark free plan. Paid plans are billed in USD via PayPal (live checkout
                  coming next), while your business workspaces continue invoicing in ZAR.
                </p>
              </div>

              {/* Billing Interval Toggle */}
              <div
                className="inline-flex items-center gap-1 p-1 bg-slate-200/80 rounded-lg self-start shrink-0"
                role="group"
                aria-label="Billing interval"
              >
                <button
                  type="button"
                  onClick={() => setBillingInterval('monthly')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    billingInterval === 'monthly'
                      ? 'bg-white text-[#0B1F3A] shadow-sm'
                      : 'text-slate-600 hover:text-[#0B1F3A]'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setBillingInterval('annual')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    billingInterval === 'annual'
                      ? 'bg-white text-[#0B1F3A] shadow-sm'
                      : 'text-slate-600 hover:text-[#0B1F3A]'
                  }`}
                >
                  Annual (Save 20%)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {SUBSCRIPTION_PLANS.map((plan) => {
                const displayPrice =
                  billingInterval === 'annual' ? plan.annualPriceUsd : plan.monthlyPriceUsd;
                const priceSuffix =
                  plan.id === 'free_trial'
                    ? '/ month'
                    : billingInterval === 'annual'
                      ? '/ year'
                      : '/ month';
                const isPrimary = plan.id === 'free_trial';

                return (
                  <div
                    key={plan.id}
                    className={`bg-white rounded-xl p-7 flex flex-col justify-between border ${
                      plan.id === 'starter' ? 'border-teal-600/60' : 'border-slate-200'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span
                          className={`text-xs font-medium ${
                            isPrimary ? 'text-teal-700' : 'text-slate-500'
                          }`}
                        >
                          {plan.availabilityLabel}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {plan.id}
                        </span>
                      </div>

                      <h3 className="font-display font-bold text-xl text-[#0B1F3A] mb-1">
                        {plan.name}
                      </h3>
                      <p className="text-xs text-slate-500 leading-relaxed mb-4">
                        {plan.tagline}
                      </p>

                      <div className="font-mono text-2xl font-bold text-[#0B1F3A] tabular-nums mb-1">
                        {formatPlanPrice(displayPrice)}{' '}
                        <span className="text-xs font-sans font-normal text-slate-500">
                          {priceSuffix}
                        </span>
                      </div>
                      {billingInterval === 'annual' && plan.id !== 'free_trial' && (
                        <div className="text-xs font-medium text-teal-700 mb-1 tabular-nums">
                          {formatPlanPrice(plan.annualMonthlyEquivalentUsd)} / mo billed annually (save 20%)
                        </div>
                      )}
                      <div className="text-xs text-slate-500 pb-4 mb-4 border-b border-slate-100">
                        {plan.limitsSummary}
                      </div>

                      <ul className="space-y-2.5 text-sm text-slate-600 mb-6">
                        {plan.features.map((feature) => (
                          <li key={feature} className="flex items-start gap-2.5">
                            <Check
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                isPrimary ? 'text-teal-600' : 'text-slate-400'
                              }`}
                            />
                            <span>{feature}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => onNavigate(isAuthenticated ? '/dashboard' : '/register')}
                      className={`w-full py-2.5 px-4 text-sm font-semibold rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                        isPrimary
                          ? 'text-white bg-[#0B1F3A] hover:bg-[#122E54]'
                          : 'text-[#0B1F3A] border border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {isAuthenticated ? 'Open Workspace' : plan.ctaLabel}
                    </button>
                  </div>
                );
              })}
            </div>

            <p className="mt-6 text-xs text-slate-500">
              Subscription plans are priced in USD for PayPal billing (live PayPal checkout will be
              connected next). Your business workspaces remain locked to{' '}
              <span className="font-mono text-slate-700">ZAR</span> for invoices, quotes, and
              expenses. All new workspaces launch on{' '}
              <span className="font-mono text-slate-700">free_trial</span>.
            </p>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-[#0B1F3A] text-slate-300">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <BrandMark variant="light" size="sm" />
            <p className="text-xs text-slate-400 mt-2">
              Built for modern businesses everywhere.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-300">
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="hover:text-white transition-colors"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/register')}
              className="hover:text-white transition-colors"
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/forgot-password')}
              className="hover:text-white transition-colors"
            >
              Forgot Password
            </button>
            <span className="text-slate-500">
              © {new Date().getFullYear()} Kenvora
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
