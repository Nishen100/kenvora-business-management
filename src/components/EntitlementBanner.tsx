import { useEffect } from 'react';
import { ArrowRight, Lock, X } from 'lucide-react';
import type { AppRoute } from '../types/kenvora';

interface EntitlementBannerProps {
  title: string;
  description: string;
  ctaLabel?: string;
  onNavigate: (route: AppRoute) => void;
  className?: string;
}

export function EntitlementBanner({
  title,
  description,
  ctaLabel = 'View Plans',
  onNavigate,
  className = '',
}: EntitlementBannerProps) {
  return (
    <div
      role="status"
      className={`rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden ${className}`}
    >
      <div className="flex items-start gap-3 min-w-0">
        <Lock className="w-4 h-4 text-[#0B1F3A] shrink-0 mt-0.5" />
        <div className="min-w-0">
          <div className="text-sm font-semibold text-[#0B1F3A]">{title}</div>
          <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{description}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => onNavigate('/subscription')}
        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#122E54] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
      >
        <span>{ctaLabel}</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

interface EntitlementModalProps {
  title: string;
  description: string;
  currentPlanLabel: string;
  recommendedPlanLabel?: string;
  onClose: () => void;
  onNavigate: (route: AppRoute) => void;
}

export function EntitlementModal({
  title,
  description,
  currentPlanLabel,
  recommendedPlanLabel,
  onClose,
  onNavigate,
}: EntitlementModalProps) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="entitlement-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/50"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-teal-700 mb-1">
              Current plan: {currentPlanLabel}
              {recommendedPlanLabel ? ` · Recommended: ${recommendedPlanLabel}` : ''}
            </p>
            <h3
              id="entitlement-modal-title"
              className="font-display text-lg font-bold text-[#0B1F3A]"
            >
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upgrade notice"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">{description}</p>

        <p className="text-xs text-slate-500 leading-relaxed">
          All of your existing records stay visible and readable. Visit Subscription &amp; Billing
          to compare plans and limits.
        </p>

        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigate('/subscription');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#122E54] rounded-lg transition-colors whitespace-nowrap"
          >
            <span>Go to Subscription</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
