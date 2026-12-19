import {
  SUBSCRIPTION_PLANS,
  type SubscriptionPlanDefinition,
  type SubscriptionStatus,
  type SubscriptionTier,
} from '../types/kenvora';

export type EntitlementFeature =
  | 'csv_export'
  | 'vat_reports'
  | 'print_layouts'
  | 'recurring_reminders'
  | 'multi_business'
  | 'role_based_access'
  | 'audit_history'
  | 'priority_support';

export type EntitlementLimitKey =
  | 'maxBusinesses'
  | 'maxCustomers'
  | 'maxInvoicesPerMonth'
  | 'maxStaffSeats';

/** A limit value of `null` represents unlimited usage. */
export type PlanLimits = Record<EntitlementLimitKey, number | null>;

export type PlanFeatureMap = Record<EntitlementFeature, boolean>;

export interface TierEntitlements {
  tier: SubscriptionTier;
  plan: SubscriptionPlanDefinition;
  limits: PlanLimits;
  features: PlanFeatureMap;
}

const LIMITS_BY_TIER: Record<SubscriptionTier, PlanLimits> = {
  free_trial: {
    maxBusinesses: 1,
    maxCustomers: 25,
    maxInvoicesPerMonth: 20,
    maxStaffSeats: 1,
  },
  starter: {
    maxBusinesses: 2,
    maxCustomers: 250,
    maxInvoicesPerMonth: 150,
    maxStaffSeats: 3,
  },
  growth: {
    maxBusinesses: 10,
    maxCustomers: null,
    maxInvoicesPerMonth: null,
    maxStaffSeats: 10,
  },
};

const FEATURES_BY_TIER: Record<SubscriptionTier, PlanFeatureMap> = {
  free_trial: {
    csv_export: true,
    vat_reports: false,
    print_layouts: false,
    recurring_reminders: false,
    multi_business: false,
    role_based_access: false,
    audit_history: false,
    priority_support: false,
  },
  starter: {
    csv_export: true,
    vat_reports: true,
    print_layouts: true,
    recurring_reminders: true,
    multi_business: true,
    role_based_access: false,
    audit_history: false,
    priority_support: false,
  },
  growth: {
    csv_export: true,
    vat_reports: true,
    print_layouts: true,
    recurring_reminders: true,
    multi_business: true,
    role_based_access: true,
    audit_history: true,
    priority_support: true,
  },
};

const PLAN_BY_TIER = SUBSCRIPTION_PLANS.reduce<Record<SubscriptionTier, SubscriptionPlanDefinition>>(
  (acc, plan) => {
    acc[plan.id] = plan;
    return acc;
  },
  {} as Record<SubscriptionTier, SubscriptionPlanDefinition>,
);

export const TIER_ENTITLEMENTS: Record<SubscriptionTier, TierEntitlements> = {
  free_trial: {
    tier: 'free_trial',
    plan: PLAN_BY_TIER.free_trial,
    limits: LIMITS_BY_TIER.free_trial,
    features: FEATURES_BY_TIER.free_trial,
  },
  starter: {
    tier: 'starter',
    plan: PLAN_BY_TIER.starter,
    limits: LIMITS_BY_TIER.starter,
    features: FEATURES_BY_TIER.starter,
  },
  growth: {
    tier: 'growth',
    plan: PLAN_BY_TIER.growth,
    limits: LIMITS_BY_TIER.growth,
    features: FEATURES_BY_TIER.growth,
  },
};

/**
 * Returns the effective tier for access checks.
 * Cancelled subscriptions fall back to `free_trial` entitlements.
 */
export function resolveEffectiveTier(
  tier: SubscriptionTier,
  status?: SubscriptionStatus,
): SubscriptionTier {
  if (status === 'cancelled') {
    return 'free_trial';
  }
  return tier;
}

export function getPlanForTier(tier: SubscriptionTier): SubscriptionPlanDefinition {
  return TIER_ENTITLEMENTS[tier].plan;
}

export function getEntitlementsForTier(
  tier: SubscriptionTier,
  status?: SubscriptionStatus,
): TierEntitlements {
  return TIER_ENTITLEMENTS[resolveEffectiveTier(tier, status)];
}

export function canAccessFeature(
  tier: SubscriptionTier,
  feature: EntitlementFeature,
  status?: SubscriptionStatus,
): boolean {
  return TIER_ENTITLEMENTS[resolveEffectiveTier(tier, status)].features[feature];
}

export function getLimitForTier(
  tier: SubscriptionTier,
  limit: EntitlementLimitKey,
  status?: SubscriptionStatus,
): number | null {
  return TIER_ENTITLEMENTS[resolveEffectiveTier(tier, status)].limits[limit];
}

/**
 * Checks whether adding one more item is permitted under the tier's limit.
 */
export function isWithinLimit(
  tier: SubscriptionTier,
  limit: EntitlementLimitKey,
  currentCount: number,
  status?: SubscriptionStatus,
): boolean {
  const max = getLimitForTier(tier, limit, status);
  if (max === null) {
    return true;
  }
  return currentCount < max;
}

export function formatLimit(limit: number | null): string {
  return limit === null ? 'Unlimited' : limit.toLocaleString('en-ZA');
}
