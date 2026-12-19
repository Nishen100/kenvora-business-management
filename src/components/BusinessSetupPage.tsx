import React, { useState } from 'react';
import { ArrowLeft, Building2, CheckCircle2, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  formatLimit,
  getLimitForTier,
  getPlanForTier,
  isWithinLimit,
  resolveEffectiveTier,
} from '../lib/entitlements';
import { validateBusinessForm } from '../lib/validation';
import {
  INDUSTRIES,
  type AppRoute,
  type BusinessFormInput,
} from '../types/kenvora';
import { BrandMark } from './BrandMark';
import { EntitlementBanner, EntitlementModal } from './EntitlementBanner';

interface BusinessSetupPageProps {
  onNavigate: (route: AppRoute) => void;
  hasExistingBusiness: boolean;
}

export function BusinessSetupPage({
  onNavigate,
  hasExistingBusiness,
}: BusinessSetupPageProps) {
  const { user, userProfile, businesses, activeBusiness, createBusinessWorkspace, logout } =
    useAuth();

  const tier = activeBusiness?.subscriptionTier || 'free_trial';
  const status = activeBusiness?.subscriptionStatus || 'trial';
  const effectiveTier = resolveEffectiveTier(tier, status);
  const effectivePlan = getPlanForTier(effectiveTier);
  const businessLimit = getLimitForTier(tier, 'maxBusinesses', status);
  const canAddBusiness =
    !hasExistingBusiness || isWithinLimit(tier, 'maxBusinesses', businesses.length, status);

  const [form, setForm] = useState<BusinessFormInput>({
    name: '',
    industry: INDUSTRIES[0],
    registrationNumber: '',
    vatRegistered: false,
    vatNumber: '',
    email: user?.email || '',
    phone: userProfile?.phone || '',
    address: '',
    city: '',
    province: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [limitModalOpen, setLimitModalOpen] = useState(false);

  const updateField = <K extends keyof BusinessFormInput>(
    key: K,
    value: BusinessFormInput[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!canAddBusiness) {
      setLimitModalOpen(true);
      return;
    }

    const validationErrors = validateBusinessForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      await createBusinessWorkspace(form);
      onNavigate('/dashboard');
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to create your business workspace. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-5 sm:px-8 h-[72px] flex items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <BrandMark variant="dark" size="sm" />
          </div>
          <div className="flex items-center gap-4">
            {hasExistingBusiness && (
              <button
                type="button"
                onClick={() => onNavigate('/dashboard')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0B1F3A] whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Dashboard</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void logout().then(() => onNavigate('/'))}
              className="text-sm font-medium text-slate-600 hover:text-red-700 whitespace-nowrap shrink-0"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-5 sm:px-8 py-10">
        <div className="mb-8">
          <p className="text-sm font-medium text-teal-700 mb-1.5">
            Workspace Provisioning · Multi-Tenant Setup
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight mb-2">
            {hasExistingBusiness ? 'Add another business workspace' : 'Set up your business profile'}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-2xl">
            Each business receives an isolated workspace with its own unique businessId, tax
            profile, and ZAR financial context.
          </p>
        </div>

        {!canAddBusiness && (
          <EntitlementBanner
            title={`Business workspace limit reached on ${effectivePlan.name}`}
            description={`Your account has ${businesses.length} of ${formatLimit(businessLimit)} business workspaces allowed on ${effectivePlan.name}. Existing workspaces remain active and accessible.`}
            ctaLabel="View Plans"
            onNavigate={onNavigate}
            className="mb-6"
          />
        )}

        {submitError && (
          <div
            role="alert"
            className="mb-6 p-4 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800"
          >
            {submitError}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-8"
          noValidate
        >
          {/* Section 1: Identity */}
          <div>
            <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-slate-100">
              <Building2 className="w-4 h-4 text-teal-600" />
              <h2 className="font-display font-semibold text-base text-[#0B1F3A]">
                01. Business Identity
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="sm:col-span-2">
                <label
                  htmlFor="biz-name"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Business trading or registered name *
                </label>
                <input
                  id="biz-name"
                  type="text"
                  required
                  maxLength={120}
                  value={form.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  placeholder="e.g. Northstar Operations Ltd"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
                {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
              </div>

              <div>
                <label
                  htmlFor="biz-industry"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Industry sector *
                </label>
                <select
                  id="biz-industry"
                  value={form.industry}
                  onChange={(e) => updateField('industry', e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                >
                  {INDUSTRIES.map((sector) => (
                    <option key={sector} value={sector}>
                      {sector}
                    </option>
                  ))}
                </select>
                {errors.industry && <p className="mt-1 text-xs text-red-600">{errors.industry}</p>}
              </div>

              <div>
                <label
                  htmlFor="biz-reg"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Business registration number (optional)
                </label>
                <input
                  id="biz-reg"
                  type="text"
                  maxLength={40}
                  value={form.registrationNumber}
                  onChange={(e) => updateField('registrationNumber', e.target.value)}
                  placeholder="e.g. 2024/123456/07"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 font-mono"
                />
                {errors.registrationNumber && (
                  <p className="mt-1 text-xs text-red-600">{errors.registrationNumber}</p>
                )}
              </div>
            </div>
          </div>

          {/* Section 2: Tax & Currency */}
          <div>
            <h2 className="font-display font-semibold text-base text-[#0B1F3A] mb-4 pb-3 border-b border-slate-100">
              02. Tax &amp; Currency Settings
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-start">
              <div>
                <span className="block text-sm font-medium text-slate-700 mb-1.5">
                  VAT registration status
                </span>
                <label className="inline-flex items-center gap-2.5 cursor-pointer py-2">
                  <input
                    type="checkbox"
                    checked={form.vatRegistered}
                    onChange={(e) => updateField('vatRegistered', e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                  />
                  <span className="text-sm text-slate-700">
                    This business is VAT / tax registered
                  </span>
                </label>
              </div>

              {form.vatRegistered ? (
                <div>
                  <label
                    htmlFor="biz-vat"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    VAT / Tax ID *
                  </label>
                  <input
                    id="biz-vat"
                    type="text"
                    maxLength={20}
                    value={form.vatNumber}
                    onChange={(e) => updateField('vatNumber', e.target.value)}
                    placeholder="e.g. 4123456789"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                  />
                  {errors.vatNumber && (
                    <p className="mt-1 text-xs text-red-600">{errors.vatNumber}</p>
                  )}
                </div>
              ) : (
                <div>
                  <span className="block text-sm font-medium text-slate-700 mb-1.5">
                    Workspace currency
                  </span>
                  <div className="px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg bg-slate-50 text-slate-700 font-mono">
                    ZAR
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Section 3: Contact & Address */}
          <div>
            <h2 className="font-display font-semibold text-base text-[#0B1F3A] mb-4 pb-3 border-b border-slate-100">
              03. Contact &amp; Physical Location
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="biz-email"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Business email *
                </label>
                <input
                  id="biz-email"
                  type="email"
                  required
                  maxLength={120}
                  value={form.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  placeholder="accounts@company.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
                {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
              </div>

              <div>
                <label
                  htmlFor="biz-phone"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Business telephone (optional)
                </label>
                <input
                  id="biz-phone"
                  type="tel"
                  maxLength={30}
                  value={form.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  placeholder="+00 000 000 0000"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
                {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone}</p>}
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="biz-address"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Street address (optional)
                </label>
                <input
                  id="biz-address"
                  type="text"
                  maxLength={250}
                  value={form.address}
                  onChange={(e) => updateField('address', e.target.value)}
                  placeholder="e.g. Suite 400, 120 Commerce Ave"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
              </div>

              <div>
                <label
                  htmlFor="biz-city"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  City or town (optional)
                </label>
                <input
                  id="biz-city"
                  type="text"
                  maxLength={80}
                  value={form.city}
                  onChange={(e) => updateField('city', e.target.value)}
                  placeholder="Enter city"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
              </div>

              <div>
                <label
                  htmlFor="biz-province"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  State / Province / Region (optional)
                </label>
                <input
                  id="biz-province"
                  type="text"
                  maxLength={60}
                  value={form.province}
                  onChange={(e) => updateField('province', e.target.value)}
                  placeholder="Enter state or region"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
              <span>Initialised on the Free Trial plan · Protected by businessId security rules</span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                canAddBusiness
                  ? 'text-white bg-[#0B1F3A] hover:bg-[#122E54] disabled:opacity-60'
                  : 'text-[#0B1F3A] bg-white border border-slate-300 hover:bg-slate-50'
              }`}
            >
              {!canAddBusiness && <Lock className="w-4 h-4" />}
              <span>
                {submitting
                  ? 'Creating Workspace...'
                  : canAddBusiness
                    ? 'Save & Open Dashboard'
                    : 'View Plans to Add Business'}
              </span>
            </button>
          </div>
        </form>
      </main>

      {limitModalOpen && (
        <EntitlementModal
          title="Business workspace limit reached"
          description={`You currently use ${businesses.length} of ${formatLimit(businessLimit)} workspaces on ${effectivePlan.name}. Compare Starter or Growth plans to run additional business entities.`}
          currentPlanLabel={effectivePlan.name}
          recommendedPlanLabel={effectiveTier === 'free_trial' ? 'Starter' : 'Growth'}
          onClose={() => setLimitModalOpen(false)}
          onNavigate={onNavigate}
        />
      )}
    </div>
  );
}
