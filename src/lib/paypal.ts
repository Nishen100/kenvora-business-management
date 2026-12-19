import type { BillingInterval, SubscriptionTier } from '../types/kenvora';

const DEFAULT_PAYPAL_CLIENT_ID =
  'BAAQvFsjeouDe-OPVqj5AKOlwMvyHvQgF73MADL73ybTZSUbFD2rm99_hYg-WhXT67Zr0sDnbgOFPn2yVA';

const RAW_ENV_CLIENT_ID = (import.meta.env.VITE_PAYPAL_CLIENT_ID || '').trim();

/**
 * Public PayPal JS SDK configuration (safe for client-side use).
 * NEVER place a PayPal Client Secret in frontend code or VITE_* variables.
 */
export const PAYPAL_CLIENT_ID = RAW_ENV_CLIENT_ID || DEFAULT_PAYPAL_CLIENT_ID;

export const PAYPAL_CLIENT_ID_SOURCE: 'env' | 'fallback' = RAW_ENV_CLIENT_ID
  ? 'env'
  : 'fallback';

type PaidTier = Exclude<SubscriptionTier, 'free_trial'>;

/**
 * Maps each paid Kenvora tier + billing interval to its PayPal Subscription Plan ID.
 * Add the remaining annual Plan IDs via env vars or directly below when ready.
 */
export const PAYPAL_PLAN_IDS: Record<PaidTier, Record<BillingInterval, string>> = {
  starter: {
    monthly:
      (import.meta.env.VITE_PAYPAL_PLAN_STARTER_MONTHLY || '').trim() ||
      'P-4Y8378540Y399072UNMTGGGI',
    annual: (import.meta.env.VITE_PAYPAL_PLAN_STARTER_ANNUAL || '').trim(),
  },
  growth: {
    monthly:
      (import.meta.env.VITE_PAYPAL_PLAN_GROWTH_MONTHLY || '').trim() ||
      'P-11631777K9712230DNMTGXOA',
    annual: (import.meta.env.VITE_PAYPAL_PLAN_GROWTH_ANNUAL || '').trim(),
  },
};

export function getPayPalPlanId(
  tier: SubscriptionTier,
  interval: BillingInterval
): string | null {
  if (tier === 'free_trial') return null;
  const planId = PAYPAL_PLAN_IDS[tier][interval].trim();
  return planId.length > 0 ? planId : null;
}

export function buildPayPalSdkUrl(clientId: string): string {
  const params = new URLSearchParams({
    'client-id': clientId.trim(),
    vault: 'true',
    intent: 'subscription',
  });
  return `https://www.paypal.com/sdk/js?${params.toString()}`;
}

export interface PayPalButtonsInstance {
  render: (container: HTMLElement) => Promise<void>;
  close?: () => Promise<void>;
}

export interface PayPalSubscriptionActions {
  subscription: {
    create: (payload: { plan_id: string; custom_id?: string }) => Promise<string>;
  };
}

export interface PayPalApproveData {
  subscriptionID?: string;
}

export interface PayPalNamespace {
  Buttons: (options: {
    style?: {
      shape?: 'rect' | 'pill';
      color?: 'gold' | 'blue' | 'silver' | 'white' | 'black';
      layout?: 'vertical' | 'horizontal';
      label?: 'paypal' | 'checkout' | 'buynow' | 'pay' | 'subscribe';
    };
    createSubscription: (
      data: Record<string, unknown>,
      actions: PayPalSubscriptionActions
    ) => Promise<string>;
    onApprove: (data: PayPalApproveData) => void | Promise<void>;
    onCancel?: () => void;
    onError?: (err: unknown) => void;
  }) => PayPalButtonsInstance;
}

declare global {
  interface Window {
    paypal?: PayPalNamespace;
  }
}

export type PayPalSdkErrorCode =
  | 'missing_client_id'
  | 'script_load_error'
  | 'sdk_missing_buttons'
  | 'timeout';

export class PayPalSdkError extends Error {
  readonly code: PayPalSdkErrorCode;
  readonly sdkUrl?: string;

  constructor(code: PayPalSdkErrorCode, message: string, sdkUrl?: string) {
    super(message);
    this.name = 'PayPalSdkError';
    this.code = code;
    this.sdkUrl = sdkUrl;
  }
}

let sdkLoadPromise: Promise<PayPalNamespace> | null = null;
let loadedClientId: string | null = null;

const SDK_LOAD_TIMEOUT_MS = 15000;

function resetSdkLoader(scriptEl?: HTMLScriptElement | null): void {
  sdkLoadPromise = null;
  loadedClientId = null;
  if (scriptEl) {
    scriptEl.remove();
  }
}

function getMaskedClientId(clientId: string): string {
  const trimmed = clientId.trim();
  if (trimmed.length <= 12) return trimmed;
  return `${trimmed.slice(0, 6)}...${trimmed.slice(-4)}`;
}

/**
 * Loads the PayPal Subscriptions JS SDK once on demand using vault=true&intent=subscription.
 */
export function loadPayPalSdk(clientId: string = PAYPAL_CLIENT_ID): Promise<PayPalNamespace> {
  const trimmedClientId = clientId.trim();

  if (!trimmedClientId) {
    return Promise.reject(
      new PayPalSdkError(
        'missing_client_id',
        'VITE_PAYPAL_CLIENT_ID is missing or empty, and no fallback PayPal Client ID is configured.'
      )
    );
  }

  const sdkUrl = buildPayPalSdkUrl(trimmedClientId);

  if (window.paypal && typeof window.paypal.Buttons === 'function' && loadedClientId === trimmedClientId) {
    return Promise.resolve(window.paypal);
  }

  if (sdkLoadPromise && loadedClientId === trimmedClientId) {
    return sdkLoadPromise;
  }

  const existingScript = document.querySelector<HTMLScriptElement>(
    'script[data-kenvora-paypal-sdk="true"]'
  );
  if (existingScript && existingScript.src !== sdkUrl) {
    existingScript.remove();
  }

  loadedClientId = trimmedClientId;
  sdkLoadPromise = new Promise<PayPalNamespace>((resolve, reject) => {
    const script =
      existingScript && existingScript.src === sdkUrl
        ? existingScript
        : document.createElement('script');

    let settled = false;
    const timeoutId = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      resetSdkLoader(script);
      reject(
        new PayPalSdkError(
          'timeout',
          `PayPal SDK script timed out after ${SDK_LOAD_TIMEOUT_MS / 1000}s while loading (Client ID source: ${PAYPAL_CLIENT_ID_SOURCE}, ${getMaskedClientId(trimmedClientId)}).`,
          sdkUrl
        )
      );
    }, SDK_LOAD_TIMEOUT_MS);

    const finalizeResolve = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      if (window.paypal && typeof window.paypal.Buttons === 'function') {
        resolve(window.paypal);
      } else {
        resetSdkLoader(script);
        reject(
          new PayPalSdkError(
            'sdk_missing_buttons',
            `PayPal SDK script loaded from paypal.com, but window.paypal.Buttons is unavailable. Verify the Client ID (${getMaskedClientId(trimmedClientId)}) and that Subscriptions are enabled on the PayPal account.`,
            sdkUrl
          )
        );
      }
    };

    const finalizeScriptError = (event?: Event | string) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      resetSdkLoader(script);
      const eventDetail =
        typeof event === 'string' && event.trim()
          ? ` (${event})`
          : event && typeof event === 'object' && 'type' in event && event.type
            ? ` (event: ${event.type})`
            : '';
      const envNote =
        PAYPAL_CLIENT_ID_SOURCE === 'env'
          ? `using VITE_PAYPAL_CLIENT_ID (${getMaskedClientId(trimmedClientId)})`
          : `using default live Client ID (${getMaskedClientId(trimmedClientId)}); VITE_PAYPAL_CLIENT_ID is not set`;
      reject(
        new PayPalSdkError(
          'script_load_error',
          `PayPal SDK script failed to load${eventDetail} while ${envNote}. This is usually caused by a blocked request (ad-blocker/firewall/CSP), network issue, or an invalid/unapproved PayPal Client ID for this domain.`,
          sdkUrl
        )
      );
    };

    if (script.parentElement) {
      if (window.paypal && typeof window.paypal.Buttons === 'function') {
        finalizeResolve();
        return;
      }
      script.addEventListener('load', finalizeResolve, { once: true });
      script.addEventListener('error', finalizeScriptError, { once: true });
      return;
    }

    script.src = sdkUrl;
    script.async = true;
    script.setAttribute('data-sdk-integration-source', 'button-factory');
    script.setAttribute('data-kenvora-paypal-sdk', 'true');
    script.onload = finalizeResolve;
    script.onerror = finalizeScriptError;

    document.head.appendChild(script);
  });

  return sdkLoadPromise;
}
