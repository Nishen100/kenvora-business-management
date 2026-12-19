import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { formatFirebaseAuthError, useAuth } from '../context/AuthContext';
import { validateEmail, validateFullName, validatePassword } from '../lib/validation';
import type { AppRoute } from '../types/kenvora';
import { BrandMark } from './BrandMark';

interface AuthPagesProps {
  mode: 'login' | 'register' | 'forgot-password';
  onNavigate: (route: AppRoute) => void;
}

export function AuthPages({ mode, onNavigate }: AuthPagesProps) {
  const { registerWithEmail, loginWithEmail, sendPasswordReset } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const emailErr = validateEmail(email);
    if (emailErr) {
      setErrorMessage(emailErr);
      return;
    }

    if (mode === 'forgot-password') {
      setSubmitting(true);
      try {
        await sendPasswordReset(email);
        setSuccessMessage(
          'Password reset instructions have been sent to your email address. Please check your inbox and spam folder.'
        );
      } catch (err) {
        setErrorMessage(formatFirebaseAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'register') {
      const nameErr = validateFullName(fullName);
      if (nameErr) {
        setErrorMessage(nameErr);
        return;
      }
      const passErr = validatePassword(password);
      if (passErr) {
        setErrorMessage(passErr);
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Passwords do not match.');
        return;
      }

      setSubmitting(true);
      try {
        await registerWithEmail(fullName, email, password);
        onNavigate('/setup');
      } catch (err) {
        setErrorMessage(formatFirebaseAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'login') {
      if (!password) {
        setErrorMessage('Please enter your password.');
        return;
      }
      setSubmitting(true);
      try {
        await loginWithEmail(email, password);
        onNavigate('/dashboard');
      } catch (err) {
        setErrorMessage(formatFirebaseAuthError(err));
      } finally {
        setSubmitting(false);
      }
    }
  };

  const title =
    mode === 'register'
      ? 'Create your Kenvora account'
      : mode === 'forgot-password'
        ? 'Reset your password'
        : 'Sign in to Kenvora';

  const subtitle =
    mode === 'register'
      ? 'Register once to set up and manage one or more businesses.'
      : mode === 'forgot-password'
        ? 'Enter your account email and we will send you a secure reset link.'
        : 'Access your private multi-business workspace.';

  return (
    <div className="min-h-screen bg-slate-50 grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand Panel */}
      <aside className="lg:col-span-5 bg-[#0B1F3A] text-white p-8 sm:p-12 flex flex-col justify-between">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-2 text-xs text-slate-300 hover:text-white mb-10 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Kenvora home</span>
          </button>

          <div className="mb-8">
            <BrandMark variant="light" size="md" />
          </div>

          <h1
            className="font-display font-bold text-2xl sm:text-3xl leading-tight mb-3"
            style={{ textWrap: 'balance' }}
          >
            One workspace for every business.
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-md">
            Built for businesses of every kind across retail, trades, hospitality,
            and professional services.
          </p>
        </div>

        <div className="mt-10 pt-8 border-t border-white/15 space-y-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-teal-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-medium text-white">Tenant-isolated workspaces</div>
              <div className="text-xs text-slate-400">
                Every business record is isolated by businessId with Firestore security rules.
              </div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-teal-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-medium text-white">Firebase Authentication</div>
              <div className="text-xs text-slate-400">
                Passwords are never stored in Firestore or application databases.
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Right Form Panel */}
      <main className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12 bg-white">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <h2 className="font-display text-2xl font-bold text-[#0B1F3A] tracking-tight mb-2">
              {title}
            </h2>
            <p className="text-sm text-slate-600">{subtitle}</p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800"
            >
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="mb-6 p-4 rounded-lg border border-teal-200 bg-teal-50 text-sm text-teal-900 flex items-start gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-full-name"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Full name
                </label>
                <input
                  id="auth-full-name"
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={100}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Thabo Mokoena"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                maxLength={120}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@company.com"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
              />
            </div>

            {mode !== 'forgot-password' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="auth-password"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => onNavigate('/forgot-password')}
                      className="text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
                    className="w-full px-3.5 py-2.5 pr-11 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-800 rounded"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Confirm password
                </label>
                <input
                  id="auth-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#122E54] disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
            >
              {submitting
                ? 'Processing...'
                : mode === 'register'
                  ? 'Create Account & Continue'
                  : mode === 'forgot-password'
                    ? 'Send Password Reset Link'
                    : 'Sign In'}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-slate-200 text-sm text-slate-600 flex flex-wrap items-center justify-between gap-2">
            {mode === 'login' && (
              <>
                <span>New to Kenvora?</span>
                <button
                  type="button"
                  onClick={() => onNavigate('/register')}
                  className="font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                >
                  Create an account
                </button>
              </>
            )}
            {mode === 'register' && (
              <>
                <span>Already have an account?</span>
                <button
                  type="button"
                  onClick={() => onNavigate('/login')}
                  className="font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                >
                  Sign in instead
                </button>
              </>
            )}
            {mode === 'forgot-password' && (
              <>
                <span>Remembered your password?</span>
                <button
                  type="button"
                  onClick={() => onNavigate('/login')}
                  className="font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                >
                  Return to sign in
                </button>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
