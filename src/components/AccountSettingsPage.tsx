import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, KeyRound, Lock, Plus, ShieldCheck } from 'lucide-react';
import { formatFirebaseAuthError, useAuth } from '../context/AuthContext';
import {
  formatLimit,
  getLimitForTier,
  getPlanForTier,
  isWithinLimit,
  resolveEffectiveTier,
} from '../lib/entitlements';
import { validateBusinessForm, validateFullName } from '../lib/validation';
import {
  INDUSTRIES,
  type AppRoute,
  type BusinessFormInput,
} from '../types/kenvora';
import { EntitlementModal } from './EntitlementBanner';

interface AccountSettingsPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function AccountSettingsPage({ onNavigate }: AccountSettingsPageProps) {
  const {
    user,
    userProfile,
    businesses,
    activeBusiness,
    updateUserProfileInfo,
    updateBusinessWorkspace,
    switchActiveBusiness,
    sendPasswordReset,
    resendVerificationEmail,
    logout,
  } = useAuth();

  // Personal Profile State
  const [fullName, setFullName] = useState(userProfile?.fullName || user?.displayName || '');
  const [userPhone, setUserPhone] = useState(userProfile?.phone || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Business Profile State
  const [bizForm, setBizForm] = useState<BusinessFormInput>({
    name: activeBusiness?.name || '',
    industry: activeBusiness?.industry || INDUSTRIES[0],
    registrationNumber: activeBusiness?.registrationNumber || '',
    vatRegistered: activeBusiness?.vatRegistered || false,
    vatNumber: activeBusiness?.vatNumber || '',
    email: activeBusiness?.email || '',
    phone: activeBusiness?.phone || '',
    address: activeBusiness?.address || '',
    city: activeBusiness?.city || '',
    province: activeBusiness?.province || '',
  });
  const [bizSaving, setBizSaving] = useState(false);
  const [bizErrors, setBizErrors] = useState<Record<string, string>>({});
  const [bizMessage, setBizMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Security actions
  const [securityMessage, setSecurityMessage] = useState<string | null>(null);
  const [securityError, setSecurityError] = useState<string | null>(null);
  const [limitModalOpen, setLimitModalOpen] = useState(false);

  const tier = activeBusiness?.subscriptionTier || 'free_trial';
  const status = activeBusiness?.subscriptionStatus || 'trial';
  const effectiveTier = resolveEffectiveTier(tier, status);
  const effectivePlan = getPlanForTier(effectiveTier);
  const businessLimit = getLimitForTier(tier, 'maxBusinesses', status);
  const canAddBusiness = isWithinLimit(tier, 'maxBusinesses', businesses.length, status);

  useEffect(() => {
    setFullName(userProfile?.fullName || user?.displayName || '');
    setUserPhone(userProfile?.phone || '');
  }, [userProfile, user]);

  useEffect(() => {
    if (!activeBusiness) return;
    setBizForm({
      name: activeBusiness.name || '',
      industry: activeBusiness.industry || INDUSTRIES[0],
      registrationNumber: activeBusiness.registrationNumber || '',
      vatRegistered: Boolean(activeBusiness.vatRegistered),
      vatNumber: activeBusiness.vatNumber || '',
      email: activeBusiness.email || '',
      phone: activeBusiness.phone || '',
      address: activeBusiness.address || '',
      city: activeBusiness.city || '',
      province: activeBusiness.province || '',
    });
    setBizErrors({});
    setBizMessage(null);
  }, [activeBusiness]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMessage(null);

    const nameErr = validateFullName(fullName);
    if (nameErr) {
      setProfileMessage({ type: 'err', text: nameErr });
      return;
    }

    setProfileSaving(true);
    try {
      await updateUserProfileInfo({ fullName, phone: userPhone });
      setProfileMessage({ type: 'ok', text: 'Account profile saved.' });
    } catch (err) {
      setProfileMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save profile.',
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness) return;
    setBizMessage(null);

    const validation = validateBusinessForm(bizForm);
    if (Object.keys(validation).length > 0) {
      setBizErrors(validation);
      return;
    }

    setBizSaving(true);
    try {
      await updateBusinessWorkspace(activeBusiness.businessId, bizForm);
      setBizMessage({ type: 'ok', text: 'Business profile updated in Firestore.' });
    } catch (err) {
      setBizMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update business profile.',
      });
    } finally {
      setBizSaving(false);
    }
  };

  const handleTriggerPasswordReset = async () => {
    if (!user?.email) return;
    setSecurityMessage(null);
    setSecurityError(null);
    try {
      await sendPasswordReset(user.email);
      setSecurityMessage(`Password reset link sent to ${user.email}.`);
    } catch (err) {
      setSecurityError(formatFirebaseAuthError(err));
    }
  };

  const handleResendVerification = async () => {
    setSecurityMessage(null);
    setSecurityError(null);
    try {
      await resendVerificationEmail();
      setSecurityMessage('Verification email sent to your inbox.');
    } catch (err) {
      setSecurityError(formatFirebaseAuthError(err));
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      {/* 1. Account Holder Profile */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="pb-4 mb-6 border-b border-slate-100">
          <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
            01. Account Holder Profile
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Personal details are isolated under your private user record and never shared across tenants.
          </p>
        </div>

        {profileMessage && (
          <div
            role={profileMessage.type === 'err' ? 'alert' : 'status'}
            className={`mb-5 p-3.5 rounded-lg border text-sm flex items-center gap-2 ${
              profileMessage.type === 'ok'
                ? 'bg-teal-50 border-teal-200 text-teal-900'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {profileMessage.type === 'ok' && <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />}
            <span>{profileMessage.text}</span>
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor="settings-fullname" className="block text-sm font-medium text-slate-700 mb-1.5">
              Full name
            </label>
            <input
              id="settings-fullname"
              type="text"
              maxLength={100}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
            />
          </div>

          <div>
            <label htmlFor="settings-phone" className="block text-sm font-medium text-slate-700 mb-1.5">
              Personal contact number
            </label>
            <input
              id="settings-phone"
              type="tel"
              maxLength={30}
              value={userPhone}
              onChange={(e) => setUserPhone(e.target.value)}
              placeholder="+00 000 000 0000"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
            />
          </div>

          <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <div className="text-xs text-slate-500">
              Sign-in email: <span className="font-medium text-slate-800">{user?.email}</span>
              <span aria-hidden="true"> · </span>
              <span>{user?.emailVerified ? 'Verified' : 'Pending verification'}</span>
            </div>
            <button
              type="submit"
              disabled={profileSaving}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#122E54] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {profileSaving ? 'Saving...' : 'Save Personal Details'}
            </button>
          </div>
        </form>
      </section>

      {/* 2. Multi-Business Workspaces & Active Business Profile */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="pb-4 mb-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
              02. Business Workspaces
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Switch between your registered businesses or update the active business profile.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!canAddBusiness) {
                setLimitModalOpen(true);
                return;
              }
              onNavigate('/setup');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1F3A] border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {canAddBusiness ? <Plus className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            <span>Add Business</span>
          </button>
        </div>

        {/* Workspace Switcher List */}
        {businesses.length > 0 && (
          <div className="mb-6">
            <div className="text-xs font-medium text-slate-600 mb-2">
              Your registered businesses ({businesses.length} / {formatLimit(businessLimit)})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {businesses.map((biz) => {
                const isActive = biz.businessId === activeBusiness?.businessId;
                return (
                  <button
                    key={biz.businessId}
                    type="button"
                    onClick={() => void switchActiveBusiness(biz.businessId)}
                    className={`p-3.5 rounded-lg border text-left transition-colors ${
                      isActive
                        ? 'border-teal-600 bg-teal-50/40'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-semibold text-sm text-[#0B1F3A] truncate">
                        {biz.name}
                      </span>
                      <span className="text-[11px] font-medium text-teal-700 shrink-0">
                        {isActive ? 'Active' : 'Switch'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1 truncate">
                      {biz.industry} · {biz.province || 'Location not set'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeBusiness && (
          <>
            {bizMessage && (
              <div
                role={bizMessage.type === 'err' ? 'alert' : 'status'}
                className={`mb-5 p-3.5 rounded-lg border text-sm flex items-center gap-2 ${
                  bizMessage.type === 'ok'
                    ? 'bg-teal-50 border-teal-200 text-teal-900'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                {bizMessage.type === 'ok' && <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />}
                <span>{bizMessage.text}</span>
              </div>
            )}

            <form onSubmit={handleSaveBusiness} className="grid grid-cols-1 sm:grid-cols-2 gap-5" noValidate>
              <div className="sm:col-span-2">
                <label htmlFor="edit-biz-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Business name
                </label>
                <input
                  id="edit-biz-name"
                  type="text"
                  maxLength={120}
                  value={bizForm.name}
                  onChange={(e) => setBizForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
                {bizErrors.name && <p className="mt-1 text-xs text-red-600">{bizErrors.name}</p>}
              </div>

              <div>
                <label htmlFor="edit-biz-industry" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Industry
                </label>
                <select
                  id="edit-biz-industry"
                  value={bizForm.industry}
                  onChange={(e) => setBizForm((p) => ({ ...p, industry: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                >
                  {INDUSTRIES.map((sector) => (
                    <option key={sector} value={sector}>
                      {sector}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="edit-biz-reg" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Business registration number
                </label>
                <input
                  id="edit-biz-reg"
                  type="text"
                  maxLength={40}
                  value={bizForm.registrationNumber}
                  onChange={(e) => setBizForm((p) => ({ ...p, registrationNumber: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
              </div>

              <div>
                <span className="block text-sm font-medium text-slate-700 mb-1.5">
                  VAT registration
                </span>
                <label className="inline-flex items-center gap-2.5 py-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bizForm.vatRegistered}
                    onChange={(e) => setBizForm((p) => ({ ...p, vatRegistered: e.target.checked }))}
                    className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                  />
                  <span className="text-sm text-slate-700">VAT registered</span>
                </label>
              </div>

              {bizForm.vatRegistered && (
                <div>
                  <label htmlFor="edit-biz-vat" className="block text-sm font-medium text-slate-700 mb-1.5">
                    VAT / Tax ID
                  </label>
                  <input
                    id="edit-biz-vat"
                    type="text"
                    maxLength={20}
                    value={bizForm.vatNumber}
                    onChange={(e) => setBizForm((p) => ({ ...p, vatNumber: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                  />
                  {bizErrors.vatNumber && (
                    <p className="mt-1 text-xs text-red-600">{bizErrors.vatNumber}</p>
                  )}
                </div>
              )}

              <div>
                <label htmlFor="edit-biz-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Business email
                </label>
                <input
                  id="edit-biz-email"
                  type="email"
                  maxLength={120}
                  value={bizForm.email}
                  onChange={(e) => setBizForm((p) => ({ ...p, email: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
                {bizErrors.email && <p className="mt-1 text-xs text-red-600">{bizErrors.email}</p>}
              </div>

              <div>
                <label htmlFor="edit-biz-phone" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Business phone
                </label>
                <input
                  id="edit-biz-phone"
                  type="tel"
                  maxLength={30}
                  value={bizForm.phone}
                  onChange={(e) => setBizForm((p) => ({ ...p, phone: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="edit-biz-address" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Street address
                </label>
                <input
                  id="edit-biz-address"
                  type="text"
                  maxLength={250}
                  value={bizForm.address}
                  onChange={(e) => setBizForm((p) => ({ ...p, address: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
              </div>

              <div>
                <label htmlFor="edit-biz-city" className="block text-sm font-medium text-slate-700 mb-1.5">
                  City
                </label>
                <input
                  id="edit-biz-city"
                  type="text"
                  maxLength={80}
                  value={bizForm.city}
                  onChange={(e) => setBizForm((p) => ({ ...p, city: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
              </div>

              <div>
                <label htmlFor="edit-biz-province" className="block text-sm font-medium text-slate-700 mb-1.5">
                  State / Province / Region
                </label>
                <input
                  id="edit-biz-province"
                  type="text"
                  maxLength={60}
                  value={bizForm.province}
                  onChange={(e) => setBizForm((p) => ({ ...p, province: e.target.value }))}
                  placeholder="Enter state or region"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
              </div>

              <div className="sm:col-span-2 flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={bizSaving}
                  className="px-5 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  {bizSaving ? 'Saving...' : 'Update Business Profile'}
                </button>
              </div>
            </form>
          </>
        )}
      </section>

      {/* 3. Subscription Status (Read-Only) & Security Controls */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="pb-4 border-b border-slate-100">
          <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
            03. Subscription &amp; Security Controls
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Subscription tiers and security roles are locked by Firestore rules and cannot be edited from the client.
          </p>
        </div>

        {activeBusiness && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
              <div>
                <div className="text-xs text-slate-500">Current Plan</div>
                <div className="text-sm font-semibold text-[#0B1F3A] mt-0.5 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  <span>{effectivePlan.name}</span>
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Status</div>
                <div className="text-sm font-semibold text-[#0B1F3A] mt-0.5 capitalize">
                  {activeBusiness.subscriptionStatus.replace('_', ' ')}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Billing Integration</div>
                <div className="text-sm text-slate-700 mt-0.5">
                  Free Trial (Spark Tier)
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/subscription')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#122E54] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              <span>Manage Subscription</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {securityMessage && (
          <div className="p-3.5 rounded-lg border border-teal-200 bg-teal-50 text-sm text-teal-900">
            {securityMessage}
          </div>
        )}
        {securityError && (
          <div className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800">
            {securityError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleTriggerPasswordReset()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0B1F3A] border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Send Password Reset Email</span>
            </button>

            {user && !user.emailVerified && (
              <button
                type="button"
                onClick={() => void handleResendVerification()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-teal-700 border border-teal-300 hover:bg-teal-50 rounded-lg transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Resend Verification Email</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => void logout().then(() => onNavigate('/'))}
            className="px-4 py-2 text-xs font-semibold text-red-700 border border-red-200 hover:bg-red-50 rounded-lg transition-colors"
          >
            Sign Out of Kenvora
          </button>
        </div>
      </section>

      {limitModalOpen && (
        <EntitlementModal
          title="Business workspace limit reached"
          description={`Your account currently has ${businesses.length} of ${formatLimit(businessLimit)} workspaces allowed on ${effectivePlan.name}. Existing workspaces remain active and accessible.`}
          currentPlanLabel={effectivePlan.name}
          recommendedPlanLabel={effectiveTier === 'free_trial' ? 'Starter' : 'Growth'}
          onClose={() => setLimitModalOpen(false)}
          onNavigate={onNavigate}
        />
      )}
    </div>
  );
}
