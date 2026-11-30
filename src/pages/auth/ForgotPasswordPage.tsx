import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { AuthShell } from '../../components/AuthShell';
import { MdcCrest } from '../../components/MdcLogo';
import { ApiError, apiFetch } from '../../services/api';
import { forgotPasswordSchema } from '../../shared/validation';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedMessage, setSubmittedMessage] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: parsed.data.email }),
      });
      setSubmittedMessage(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to process recovery request.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      portalTitle="Account Password Recovery"
      portalSubtitle="Enter the email address associated with your Metro Dumaguete College account to request a secure password recovery link."
    >
      <div className="flex items-center gap-3 pb-5 border-b border-slate-100">
        <MdcCrest size={44} />
        <div>
          <span className="text-xs font-semibold text-[#0e6df3]">MDC Account Security</span>
          <h2 className="text-xl font-bold text-[#062558]">Forgot Password</h2>
        </div>
      </div>

      {submittedMessage ? (
        <div className="mt-6 space-y-4">
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-emerald-900 leading-relaxed">
              <p className="font-semibold">Recovery Request Recorded</p>
              <p className="mt-1">{submittedMessage}</p>
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600 leading-relaxed">
            For security, Metro Dumaguete College does not disclose whether an email address is registered. Recovery links expire after 30 minutes and may only be used once. If you need immediate assistance, contact the MDC System Administrator.
          </div>

          <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
            <Link
              to="/login"
              className="flex-1 text-center rounded-lg bg-[#0e6df3] hover:bg-[#0a58ca] text-white font-semibold py-2.5 px-4 text-xs sm:text-sm transition-colors"
            >
              Return to Sign In
            </Link>
            <button
              type="button"
              onClick={() => {
                setSubmittedMessage('');
                setEmail('');
              }}
              className="flex-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold py-2.5 px-4 text-xs sm:text-sm transition-colors cursor-pointer"
            >
              Try Another Email
            </button>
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
            <label htmlFor="recovery-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Registered Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="recovery-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@gmail.com"
                className="w-full rounded-lg border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0e6df3]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#0e6df3] hover:bg-[#0a58ca] disabled:opacity-60 text-white font-semibold py-2.5 px-4 text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{submitting ? 'Processing Request...' : 'Send Recovery Link'}</span>
          </button>

          <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Return to Portal Login
              </p>
              <Link to="/" className="text-[11px] font-semibold text-[#1264ED] hover:underline">
                Portal Selection →
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:text-[#0e6df3] text-slate-700 font-semibold py-2 px-2 transition-colors"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Student</span>
              </Link>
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
        </form>
      )}
    </AuthShell>
  );
}
