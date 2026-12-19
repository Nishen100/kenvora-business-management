import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Info,
  Lock,
  Minus,
  Receipt,
  RefreshCw,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  canAccessFeature,
  formatLimit,
  getEntitlementsForTier,
  getLimitForTier,
  getPlanForTier,
  type EntitlementFeature,
} from '../lib/entitlements';
import { db } from '../lib/firebase';
import { getPayPalPlanId } from '../lib/paypal';
import {
  SUBSCRIPTION_PLANS,
  type BillingHistoryRecord,
  type BillingInterval,
  type BillingPaymentStatus,
  type SubscriptionPlanDefinition,
  type SubscriptionTier,
} from '../types/kenvora';
import { PayPalSubscribeButton } from './PayPalSubscribeButton';

const TIER_RANK: Record<SubscriptionTier, number> = {
  free_trial: 0,
  starter: 1,
  growth: 2,
};

const FEATURE_LABELS: ReadonlyArray<{ key: EntitlementFeature; label: string }> = [
  { key: 'csv_export', label: 'CSV export' },
  { key: 'vat_reports', label: 'VAT & tax summary reports' },
  { key: 'print_layouts', label: 'Print-ready document layouts' },
  { key: 'recurring_reminders', label: 'Recurring invoice reminders' },
  { key: 'multi_business', label: 'Multiple business workspaces' },
  { key: 'role_based_access', label: 'Role-based staff access' },
  { key: 'audit_history', label: 'Full audit history' },
  { key: 'priority_support', label: 'Priority support' },
];

type PendingBillingAction =
  | { kind: 'upgrade'; plan: SubscriptionPlanDefinition; interval: BillingInterval }
  | { kind: 'downgrade'; plan: SubscriptionPlanDefinition; interval: BillingInterval }
  | { kind: 'cancel'; plan: SubscriptionPlanDefinition };

function formatZar(amount: number): string {
  return `R ${amount.toLocaleString('en-ZA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatUsd(amount: number): string {
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: amount === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatFirestoreDate(value: unknown): string {
  if (!value) return '—';
  let date: Date | null = null;

  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  } else if (typeof value === 'object') {
    const candidate = value as { toDate?: () => Date; seconds?: number };
    if (typeof candidate.toDate === 'function') {
      const parsed = candidate.toDate();
      if (parsed instanceof Date && !Number.isNaN(parsed.getTime())) date = parsed;
    } else if (typeof candidate.seconds === 'number') {
      date = new Date(candidate.seconds * 1000);
    }
  }

  if (!date) return '—';
  return date.toLocaleDateString('en-ZA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getSafeReceiptUrl(url?: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function getStatusTextClass(status: string): string {
  switch (status) {
    case 'active':
    case 'paid':
      return 'text-teal-700';
    case 'trial':
    case 'pending':
      return 'text-amber-700';
    case 'past_due':
    case 'failed':
      return 'text-red-700';
    case 'cancelled':
    case 'refunded':
      return 'text-slate-600';
    default:
      return 'text-slate-700';
  }
}

function formatStatusLabel(status: string): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function SubscriptionPage() {
  const { activeBusiness } = useAuth();
  const [billingInterval, setBillingInterval] = useState<BillingInterval>(
    activeBusiness?.billingInterval || 'monthly'
  );
  const [billingHistory, setBillingHistory] = useState<BillingHistoryRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingBillingAction | null>(null);
  const [approvedSubscription, setApprovedSubscription] = useState<{
    subscriptionId: string;
    planName: string;
    interval: BillingInterval;
  } | null>(null);
  const [copiedSubId, setCopiedSubId] = useState(false);

  const closeBillingModal = useCallback(() => {
    setPendingAction(null);
    setApprovedSubscription(null);
    setCopiedSubId(false);
  }, []);

  useEffect(() => {
    if (activeBusiness?.billingInterval) {
      setBillingInterval(activeBusiness.billingInterval);
    }
  }, [activeBusiness?.businessId, activeBusiness?.billingInterval]);

  useEffect(() => {
    if (!pendingAction) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeBillingModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pendingAction, closeBillingModal]);

  const loadBillingHistory = useCallback(async (businessId: string) => {
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const historyRef = collection(db, 'businesses', businessId, 'billingHistory');
      const historyQuery = query(historyRef, orderBy('createdAt', 'desc'), limit(50));
      const snapshot = await getDocs(historyQuery);
      const records: BillingHistoryRecord[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() as Partial<BillingHistoryRecord>;
        return {
          paymentId: docSnap.id,
          businessId: data.businessId || businessId,
          reference: data.reference || docSnap.id,
          tier: data.tier || 'free_trial',
          billingInterval: data.billingInterval || 'monthly',
          amountZar: typeof data.amountZar === 'number' ? data.amountZar : 0,
          currency: 'ZAR',
          status: (data.status as BillingPaymentStatus) || 'pending',
          paidAt: data.paidAt,
          periodStart: data.periodStart,
          periodEnd: data.periodEnd,
          invoiceUrl: data.invoiceUrl,
          createdAt: data.createdAt,
        };
      });
      setBillingHistory(records);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message.includes('permission-denied') || message.includes('Missing or insufficient permissions')) {
        setHistoryError(
          'Billing history could not be loaded yet. Confirm the latest Firestore security rules are published for this business owner account.'
        );
      } else {
        setHistoryError('Unable to load billing history right now. Please try again.');
      }
      setBillingHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!activeBusiness?.businessId) {
      setBillingHistory([]);
      setHistoryError(null);
      return;
    }
    void loadBillingHistory(activeBusiness.businessId);
  }, [activeBusiness?.businessId, loadBillingHistory]);

  if (!activeBusiness) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
        <p className="text-sm text-slate-600">Select a business workspace to view subscription details.</p>
      </div>
    );
  }

  const currentTier = activeBusiness.subscriptionTier;
  const currentStatus = activeBusiness.subscriptionStatus;
  const currentPlan = getPlanForTier(currentTier);
  const currentEntitlements = getEntitlementsForTier(currentTier, currentStatus);
  const isEffectiveDowngrade =
    currentStatus === 'cancelled' && currentTier !== 'free_trial';

  const modalTitle = pendingAction
    ? pendingAction.kind === 'cancel'
      ? 'Cancel Subscription'
      : pendingAction.kind === 'upgrade'
        ? `Upgrade to ${pendingAction.plan.name}`
        : `Downgrade to ${pendingAction.plan.name}`
    : '';

  const modalSummary = pendingAction
    ? pendingAction.kind === 'cancel'
      ? `${activeBusiness.name} is currently on ${pendingAction.plan.name}.`
      : `Selected plan: ${pendingAction.plan.name} · ${
          pendingAction.interval === 'annual' ? 'Annual' : 'Monthly'
        } (${formatUsd(
          pendingAction.interval === 'annual'
            ? pendingAction.plan.annualPriceUsd
            : pendingAction.plan.monthlyPriceUsd
        )}${
          pendingAction.plan.id === 'free_trial'
            ? ' / month'
            : pendingAction.interval === 'annual'
              ? ` / year · ${formatUsd(pendingAction.plan.annualMonthlyEquivalentUsd)} / mo`
              : ' / month'
        }).`
    : '';

  return (
    <div className="space-y-8">
      {/* 1. Current Plan & Read-Only Subscription Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <p className="text-xs text-slate-500 mb-1">
              {activeBusiness.name} · Read-only from Firestore
            </p>
            <h2 className="font-display text-xl font-bold text-[#0B1F3A]">
              Current Subscription
            </h2>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              Plan tiers, statuses, renewal dates, and payment references are locked by Firestore
              security rules and can only be updated by verified billing events.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPendingAction({ kind: 'cancel', plan: currentPlan })}
            className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start"
          >
            Cancel Subscription
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
          <div>
            <div className="text-xs text-slate-500">Current plan</div>
            <div className="mt-1 flex items-center gap-1.5 font-display text-base font-bold text-[#0B1F3A]">
              <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>{currentPlan.name}</span>
            </div>
            <div className="font-mono text-[11px] text-slate-400 mt-0.5">{currentTier}</div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Status</div>
            <div
              className={`mt-1 text-base font-semibold ${getStatusTextClass(currentStatus)}`}
            >
              {formatStatusLabel(currentStatus)}
            </div>
            {isEffectiveDowngrade && (
              <div className="text-[11px] text-slate-500 mt-0.5">
                Effective entitlements: Free Trial
              </div>
            )}
          </div>

          <div>
            <div className="text-xs text-slate-500">Billing cycle</div>
            <div className="mt-1 text-base font-semibold text-[#0B1F3A]">
              {activeBusiness.billingInterval
                ? formatStatusLabel(activeBusiness.billingInterval)
                : 'Not set'}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Invoice currency: {activeBusiness.currency} · Plans in USD
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Trial ends</div>
            <div className="mt-1 font-mono text-sm font-semibold text-[#0B1F3A] tabular-nums">
              {formatFirestoreDate(activeBusiness.trialEndsAt)}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Current period end</div>
            <div className="mt-1 font-mono text-sm font-semibold text-[#0B1F3A] tabular-nums">
              {formatFirestoreDate(activeBusiness.currentPeriodEnd)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {activeBusiness.cancelAtPeriodEnd
                ? 'Cancels at period end'
                : currentTier === 'free_trial'
                  ? 'No recurring charge'
                  : 'Renews automatically when live'}
            </div>
          </div>
        </div>

        {/* Active Entitlement Limits Strip */}
        <div className="pt-5 border-t border-slate-100 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <div className="text-xs text-slate-500">Businesses allowed</div>
            <div className="mt-0.5 font-mono text-lg font-semibold text-[#0B1F3A] tabular-nums">
              {formatLimit(currentEntitlements.limits.maxBusinesses)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Customers allowed</div>
            <div className="mt-0.5 font-mono text-lg font-semibold text-[#0B1F3A] tabular-nums">
              {formatLimit(currentEntitlements.limits.maxCustomers)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Invoices per month</div>
            <div className="mt-0.5 font-mono text-lg font-semibold text-[#0B1F3A] tabular-nums">
              {formatLimit(currentEntitlements.limits.maxInvoicesPerMonth)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Staff seats</div>
            <div className="mt-0.5 font-mono text-lg font-semibold text-[#0B1F3A] tabular-nums">
              {formatLimit(currentEntitlements.limits.maxStaffSeats)}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Plan Comparison Grid */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
              Compare Plans
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Subscription plans are billed in USD via PayPal (live PayPal checkout will be
              connected next). Your workspace invoicing remains locked to ZAR.
            </p>
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 bg-slate-200/80 rounded-lg self-start shrink-0"
            role="group"
            aria-label="Billing interval"
          >
            <button
              type="button"
              onClick={() => setBillingInterval('monthly')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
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
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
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
            const isCurrent = plan.id === currentTier;
            const isUpgrade = TIER_RANK[plan.id] > TIER_RANK[currentTier];
            const displayPrice =
              billingInterval === 'annual' ? plan.annualPriceUsd : plan.monthlyPriceUsd;
            const priceSuffix =
              plan.id === 'free_trial'
                ? '/ month'
                : billingInterval === 'annual'
                  ? '/ year'
                  : '/ month';

            return (
              <div
                key={plan.id}
                className={`bg-white rounded-xl p-6 flex flex-col justify-between border ${
                  isCurrent ? 'border-teal-600' : 'border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs mb-2">
                    <span className={isCurrent ? 'font-semibold text-teal-700' : 'text-slate-500'}>
                      {isCurrent ? 'Current plan' : plan.availabilityLabel}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">{plan.id}</span>
                  </div>

                  <h3 className="font-display font-bold text-xl text-[#0B1F3A]">{plan.name}</h3>
                  <p className="text-xs text-slate-500 leading-relaxed mt-1 mb-4">{plan.tagline}</p>

                  <div className="font-mono text-2xl font-bold text-[#0B1F3A] tabular-nums">
                    {formatUsd(displayPrice)}{' '}
                    <span className="font-sans text-xs font-normal text-slate-500">
                      {priceSuffix}
                    </span>
                  </div>
                  {billingInterval === 'annual' && plan.id !== 'free_trial' && (
                    <div className="mt-1 text-xs font-medium text-teal-700 tabular-nums">
                      {formatUsd(plan.annualMonthlyEquivalentUsd)} / mo billed annually (save 20%)
                    </div>
                  )}

                  {/* Concrete Limits */}
                  <dl className="mt-5 pt-4 border-t border-slate-100 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-500">Businesses</dt>
                      <dd className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                        {formatLimit(getLimitForTier(plan.id, 'maxBusinesses'))}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-500">Customers</dt>
                      <dd className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                        {formatLimit(getLimitForTier(plan.id, 'maxCustomers'))}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-500">Invoices / month</dt>
                      <dd className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                        {formatLimit(getLimitForTier(plan.id, 'maxInvoicesPerMonth'))}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-500">Staff seats</dt>
                      <dd className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                        {formatLimit(getLimitForTier(plan.id, 'maxStaffSeats'))}
                      </dd>
                    </div>
                  </dl>

                  {/* Entitlement Features */}
                  <ul className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs mb-6">
                    {FEATURE_LABELS.map(({ key, label }) => {
                      const included = canAccessFeature(plan.id, key);
                      return (
                        <li
                          key={key}
                          className={`flex items-center gap-2 ${
                            included ? 'text-slate-700' : 'text-slate-400'
                          }`}
                        >
                          {included ? (
                            <Check className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                          ) : (
                            <Minus className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                          )}
                          <span>{label}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {isCurrent ? (
                  <button
                    type="button"
                    disabled
                    aria-current="true"
                    className="w-full py-2.5 px-4 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg cursor-default whitespace-nowrap"
                  >
                    Current Plan
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setPendingAction({
                        kind: isUpgrade ? 'upgrade' : 'downgrade',
                        plan,
                        interval: billingInterval,
                      })
                    }
                    className={`w-full py-2.5 px-4 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                      isUpgrade
                        ? 'text-white bg-[#0B1F3A] hover:bg-[#122E54]'
                        : 'text-[#0B1F3A] bg-white border border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {isUpgrade ? `Upgrade to ${plan.name}` : `Downgrade to ${plan.name}`}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Read-Only Billing History */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0B1F3A]">Billing History</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Read-only ZAR receipts stored under{' '}
              <span className="font-mono text-slate-700">billingHistory</span>
              <span aria-hidden="true"> · </span>
              <span>
                {billingHistory.length} {billingHistory.length === 1 ? 'receipt' : 'receipts'}
              </span>
            </p>
          </div>
          <button
            type="button"
            disabled={historyLoading}
            onClick={() => void loadBillingHistory(activeBusiness.businessId)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1F3A] border border-slate-300 hover:bg-slate-50 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${historyLoading ? 'animate-spin' : ''}`} />
            <span>{historyLoading ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>

        {historyError && (
          <div
            role="alert"
            className="m-6 p-4 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-900 flex items-start gap-2.5"
          >
            <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>{historyError}</span>
          </div>
        )}

        {historyLoading && billingHistory.length === 0 ? (
          <div className="p-6 space-y-3" aria-label="Loading billing history">
            {[0, 1, 2].map((row) => (
              <div
                key={row}
                className="h-10 rounded-md bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        ) : !historyError && billingHistory.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Receipt className="w-8 h-8 text-slate-300 mx-auto mb-3" />
            <h3 className="font-display text-sm font-semibold text-[#0B1F3A]">
              No billing receipts yet
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
              Verified payment receipts and subscription invoices will appear here automatically
              once live PayPal billing is connected.
            </p>
          </div>
        ) : (
          billingHistory.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-6 whitespace-nowrap">Date</th>
                    <th className="py-3 px-4 whitespace-nowrap">Reference</th>
                    <th className="py-3 px-4 whitespace-nowrap">Plan</th>
                    <th className="py-3 px-4 whitespace-nowrap">Status</th>
                    <th className="py-3 px-4 whitespace-nowrap text-right">Amount</th>
                    <th className="py-3 px-6 whitespace-nowrap text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {billingHistory.map((record) => {
                    const safeUrl = getSafeReceiptUrl(record.invoiceUrl);
                    return (
                      <tr key={record.paymentId} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-6 text-xs font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {formatFirestoreDate(record.paidAt || record.createdAt)}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-[#0B1F3A] whitespace-nowrap">
                          {record.reference}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                          {getPlanForTier(record.tier).name}
                          <span aria-hidden="true"> · </span>
                          <span className="text-slate-500">
                            {formatStatusLabel(record.billingInterval)}
                          </span>
                        </td>
                        <td
                          className={`py-3 px-4 text-xs font-semibold whitespace-nowrap ${getStatusTextClass(
                            record.status
                          )}`}
                        >
                          {formatStatusLabel(record.status)}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-[#0B1F3A] tabular-nums text-right whitespace-nowrap">
                          {formatZar(record.amountZar)}
                        </td>
                        <td className="py-3 px-6 text-right whitespace-nowrap">
                          {safeUrl ? (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                            >
                              <span>View</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}
      </section>

      {/* PayPal Checkout & Billing Action Modal */}
      {pendingAction && (() => {
        const activePlanId =
          pendingAction.kind === 'cancel'
            ? null
            : getPayPalPlanId(pendingAction.plan.id, pendingAction.interval);
        const customId =
          pendingAction.kind === 'cancel'
            ? undefined
            : `${activeBusiness.businessId}:${pendingAction.plan.id}:${pendingAction.interval}`;

        const handleCopySubId = async (subId: string) => {
          try {
            await navigator.clipboard.writeText(subId);
            setCopiedSubId(true);
            window.setTimeout(() => setCopiedSubId(false), 2000);
          } catch {
            setCopiedSubId(false);
          }
        };

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="billing-notice-title"
          >
            <div
              className="fixed inset-0 bg-slate-900/50"
              onClick={closeBillingModal}
              aria-hidden="true"
            />
            <div className="relative z-10 w-full max-w-md max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-teal-700 mb-1">
                    {approvedSubscription
                      ? 'Subscription approved'
                      : activePlanId
                        ? 'Secure PayPal checkout'
                        : 'PayPal billing'}
                  </p>
                  <h3
                    id="billing-notice-title"
                    className="font-display text-lg font-bold text-[#0B1F3A]"
                  >
                    {approvedSubscription ? 'PayPal Subscription Approved' : modalTitle}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={closeBillingModal}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                  aria-label="Close billing modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {approvedSubscription ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-lg border border-teal-200 bg-teal-50 text-sm text-teal-950 space-y-2">
                    <div className="flex items-center gap-2 font-semibold">
                      <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                      <span>
                        {approvedSubscription.planName} ({approvedSubscription.interval}) authorized
                        with PayPal
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="font-mono text-xs text-teal-900 break-all">
                        {approvedSubscription.subscriptionId}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopySubId(approvedSubscription.subscriptionId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-teal-800 border border-teal-300 bg-white hover:bg-teal-100 rounded transition-colors whitespace-nowrap shrink-0"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedSubId ? 'Copied' : 'Copy ID'}</span>
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Save this PayPal Subscription ID for your records. Your Firestore workspace tier
                    is locked read-only from the browser and will activate automatically once the
                    server-side PayPal webhook verifier is connected.
                  </p>
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={closeBillingModal}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#122E54] rounded-lg transition-colors whitespace-nowrap"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-sm text-slate-700 leading-relaxed">{modalSummary}</p>

                  {activePlanId && pendingAction.kind !== 'cancel' ? (
                    <div className="space-y-3 pt-1">
                      <PayPalSubscribeButton
                        planId={activePlanId}
                        customId={customId}
                        color={pendingAction.plan.id === 'growth' ? 'gold' : 'blue'}
                        onApproved={(subscriptionId) =>
                          setApprovedSubscription({
                            subscriptionId,
                            planName: pendingAction.plan.name,
                            interval: pendingAction.interval,
                          })
                        }
                      />
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        Billed in USD via PayPal (Plan ID{' '}
                        <span className="font-mono text-slate-700">{activePlanId}</span>). Automatic
                        Firestore tier updates require server-side webhook verification.
                      </p>
                    </div>
                  ) : pendingAction.kind === 'cancel' ? (
                    <p className="text-xs text-slate-500 leading-relaxed">
                      You can cancel an active PayPal subscription directly from your PayPal account
                      settings. In-app cancellation will be enabled once the backend PayPal webhook
                      and management endpoint are connected.
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500 leading-relaxed">
                      {pendingAction.plan.id === 'free_trial'
                        ? 'Downgrading back to Free Trial will be handled automatically once server-side PayPal subscription management is connected. No changes have been made to Firestore.'
                        : `A PayPal Plan ID for ${pendingAction.plan.name} (${pendingAction.interval}) has not been configured yet. Add it in src/lib/paypal.ts (or via VITE_PAYPAL_PLAN_* env vars) to enable the Subscribe button for this tier.`}
                    </p>
                  )}

                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={closeBillingModal}
                      className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                    >
                      Close
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
