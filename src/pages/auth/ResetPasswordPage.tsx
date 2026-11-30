import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import { AuthShell } from '../../components/AuthShell';
import { MdcCrest } from '../../components/MdcLogo';
import { PasswordStrengthMeter } from '../../components/PasswordStrengthMeter';
import { ApiError, apiFetch } from '../../services/api';
import { resetPasswordSchema } from '../../shared/validation';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [validating, setValidating] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [tokenError, setTokenError] = useState('');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (!token) {
      setTokenValid(false);
      setTokenError('No password recovery token was provided in the link.');
      setValidating(false);
      return;
    }

    apiFetch<{ valid: boolean }>(`/api/auth/reset-password/validate?token=${encodeURIComponent(token)}`)
      .then(() => setTokenValid(true))
      .catch((err) => {
        setTokenValid(false);
        setTokenError(
          err instanceof ApiError
            ? err.message
            : 'This recovery token is invalid or has expired.'
        );
      })
      .finally(() => setValidating(false));
  }, [token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const parsed = resetPasswordSchema.safeParse({ token, newPassword, confirmPassword });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please check your new password.');
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify(parsed.data),
      });
      setCompleted(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      portalTitle="Reset Your Password"
      portalSubtitle="Establish a strong new password for your Metro Dumaguete College account. All previous active sessions will be signed out automatically."
    >
      <div className="flex items-center gap-3 pb-5 border-b border-slate-100">
        <MdcCrest size={44} />
        <div>
          <span className="text-xs font-semibold text-[#0e6df3]">MDC Account Security</span>
          <h2 className="text-xl font-bold text-[#062558]">Reset Password</h2>
        </div>
      </div>

      {validating ? (
        <div className="py-10 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-[#0e6df3]" />
          <span className="text-sm">Validating recovery token...</span>
        </div>
      ) : !tokenValid ? (
        <div className="mt-6 space-y-4">
          <div className="rounded-xl bg-red-50 border border-red-200 p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-red-800">
              <p className="font-semibold">Invalid or Expired Recovery Link</p>
              <p className="mt-1">{tokenError}</p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <Link
              to="/forgot-password"
              className="flex-1 text-center rounded-lg bg-[#0e6df3] hover:bg-[#0a58ca] text-white font-semibold py-2.5 px-4 text-xs sm:text-sm transition-colors"
            >
              Request New Recovery Link
            </Link>
            <Link
              to="/login"
              className="flex-1 text-center rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold py-2.5 px-4 text-xs sm:text-sm transition-colors"
            >
              Return to Sign In
            </Link>
          </div>
        </div>
      ) : completed ? (
        <div className="mt-6 space-y-4">
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-emerald-900">
              <p className="font-semibold">Password Reset Successful</p>
              <p className="mt-1">
                Your password has been securely updated. You may now sign in using your new credentials.
              </p>
            </div>
          </div>
          <div className="space-y-2">
            <Link
              to="/login"
              className="block w-full text-center rounded-lg bg-[#0e6df3] hover:bg-[#0a58ca] text-white font-semibold py-2.5 px-4 text-sm transition-colors"
            >
              Continue to Student Login
            </Link>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <Link
                to="/faculty/login"
                className="text-center rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:text-[#0e6df3] text-slate-700 font-semibold py-2 px-2 transition-colors"
              >
                Faculty
              </Link>
              <Link
                to="/registrar/login"
                className="text-center rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:text-[#0e6df3] text-slate-700 font-semibold py-2 px-2 transition-colors"
              >
                Registrar
              </Link>
              <Link
                to="/admin/login"
                className="text-center rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:text-[#0e6df3] text-[#062558] font-semibold py-2 px-2 transition-colors"
              >
                Admin
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700" role="alert">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">New Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new strong password"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e6df3]"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <PasswordStrengthMeter password={newPassword} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Confirm New Password</label>
            <input
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e6df3]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#0e6df3] hover:bg-[#0a58ca] disabled:opacity-60 text-white font-semibold py-2.5 px-4 text-sm transition-colors cursor-pointer"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
            <span>{submitting ? 'Updating Password...' : 'Reset Password'}</span>
          </button>
        </form>
      )}
    </AuthShell>
  );
}
