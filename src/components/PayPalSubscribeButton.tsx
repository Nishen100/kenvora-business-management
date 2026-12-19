import { useEffect, useRef, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import {
  buildPayPalSdkUrl,
  loadPayPalSdk,
  PAYPAL_CLIENT_ID,
  PAYPAL_CLIENT_ID_SOURCE,
  PayPalSdkError,
  type PayPalButtonsInstance,
} from '../lib/paypal';

interface PayPalSubscribeButtonProps {
  planId: string;
  customId?: string;
  color?: 'blue' | 'gold' | 'silver' | 'white' | 'black';
  onApproved: (subscriptionId: string) => void;
  onCancel?: () => void;
  onError?: (message: string) => void;
}

interface PayPalErrorDetails {
  reason: string;
  detail: string;
  sdkUrl?: string;
}

function formatUnknownPayPalError(err: unknown): string {
  if (err instanceof Error && err.message.trim()) {
    return err.message.trim();
  }
  if (typeof err === 'string' && err.trim()) {
    return err.trim();
  }
  if (err && typeof err === 'object') {
    const candidate = err as { message?: unknown; name?: unknown };
    if (typeof candidate.message === 'string' && candidate.message.trim()) {
      return candidate.message.trim();
    }
    try {
      return JSON.stringify(err);
    } catch {
      return String(err);
    }
  }
  return 'Unknown PayPal SDK error.';
}

export function PayPalSubscribeButton({
  planId,
  customId,
  color = 'blue',
  onApproved,
  onCancel,
  onError,
}: PayPalSubscribeButtonProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<PayPalErrorDetails | null>(null);
  const [attempt, setAttempt] = useState(0);

  const onApprovedRef = useRef(onApproved);
  const onCancelRef = useRef(onCancel);
  const onErrorRef = useRef(onError);
  onApprovedRef.current = onApproved;
  onCancelRef.current = onCancel;
  onErrorRef.current = onError;

  useEffect(() => {
    let cancelled = false;
    let buttonsInstance: PayPalButtonsInstance | null = null;
    const container = containerRef.current;

    if (!container) return undefined;

    setLoading(true);
    setLoadError(null);
    container.innerHTML = '';

    const sdkUrl = PAYPAL_CLIENT_ID.trim() ? buildPayPalSdkUrl(PAYPAL_CLIENT_ID) : undefined;

    void loadPayPalSdk()
      .then((paypal) => {
        if (cancelled || !containerRef.current) return undefined;

        buttonsInstance = paypal.Buttons({
          style: {
            shape: 'rect',
            color,
            layout: 'vertical',
            label: 'subscribe',
          },
          createSubscription: (_data, actions) => {
            const payload: { plan_id: string; custom_id?: string } = {
              plan_id: planId,
            };
            if (customId) {
              payload.custom_id = customId.slice(0, 127);
            }
            return actions.subscription.create(payload);
          },
          onApprove: (data) => {
            if (data.subscriptionID) {
              onApprovedRef.current(data.subscriptionID);
            } else {
              const detail =
                'PayPal approved the subscription request, but returned no subscriptionID.';
              setLoadError({ reason: 'Missing subscription ID', detail, sdkUrl });
              onErrorRef.current?.(detail);
            }
          },
          onCancel: () => {
            onCancelRef.current?.();
          },
          onError: (err) => {
            const detail = formatUnknownPayPalError(err);
            if (!cancelled) {
              setLoadError({
                reason: 'PayPal button error',
                detail,
                sdkUrl,
              });
            }
            onErrorRef.current?.(detail);
          },
        });

        return buttonsInstance.render(containerRef.current);
      })
      .then(() => {
        if (!cancelled) setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        let reason = 'PayPal SDK failed to initialize';
        let detail = formatUnknownPayPalError(err);
        let errorSdkUrl = sdkUrl;

        if (err instanceof PayPalSdkError) {
          errorSdkUrl = err.sdkUrl || sdkUrl;
          switch (err.code) {
            case 'missing_client_id':
              reason = 'Missing VITE_PAYPAL_CLIENT_ID';
              break;
            case 'script_load_error':
              reason = 'PayPal SDK script load error';
              break;
            case 'sdk_missing_buttons':
              reason = 'PayPal Buttons API unavailable';
              break;
            case 'timeout':
              reason = 'PayPal SDK load timeout';
              break;
          }
          detail = err.message;
        }

        setLoadError({ reason, detail, sdkUrl: errorSdkUrl });
        setLoading(false);
        onErrorRef.current?.(`${reason}: ${detail}`);
      });

    return () => {
      cancelled = true;
      if (buttonsInstance?.close) {
        void buttonsInstance.close().catch(() => {});
      }
      if (container) {
        container.innerHTML = '';
      }
    };
  }, [planId, customId, color, attempt]);

  return (
    <div className="space-y-3">
      {loading && (
        <div
          className="h-11 rounded-lg bg-slate-100 animate-pulse flex items-center justify-center text-xs text-slate-500"
          aria-live="polite"
        >
          Loading PayPal Subscribe button...
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-xs text-red-900 space-y-2"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div className="min-w-0 space-y-1">
              <div className="font-semibold text-red-900">{loadError.reason}</div>
              <p className="leading-relaxed text-red-800">{loadError.detail}</p>
              <p className="text-[11px] text-red-700/90">
                Client ID source:{' '}
                <span className="font-mono">
                  {PAYPAL_CLIENT_ID_SOURCE === 'env'
                    ? 'VITE_PAYPAL_CLIENT_ID'
                    : 'default live Client ID (VITE_PAYPAL_CLIENT_ID not set)'}
                </span>
              </p>
              {loadError.sdkUrl && (
                <p className="font-mono text-[10px] text-red-700/80 break-all">
                  SDK URL: {loadError.sdkUrl}
                </p>
              )}
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setAttempt((prev) => prev + 1)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-red-800 bg-white border border-red-300 hover:bg-red-100 rounded-md transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Retry</span>
            </button>
          </div>
        </div>
      )}

      <div ref={containerRef} id={`paypal-button-container-${planId}`} className="min-h-[44px]" />
    </div>
  );
}
