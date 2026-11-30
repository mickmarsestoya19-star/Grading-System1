import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock, Loader2 } from 'lucide-react';
import { AuthShell } from '../../components/AuthShell';
import { MdcCrest } from '../../components/MdcLogo';
import { ApiError, apiFetch } from '../../services/api';

export function AccountVerifiedPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [loading, setLoading] = useState(Boolean(token));
  const [verified, setVerified] = useState(!token);
  const [accountStatus, setAccountStatus] = useState<string>('approved');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    apiFetch<{ verified: boolean; accountStatus: string }>(
      `/api/auth/verify-email?token=${encodeURIComponent(token)}`
    )
      .then((res) => {
        setVerified(res.verified);
        setAccountStatus(res.accountStatus);
      })
      .catch((err) => {
        setVerified(false);
        setError(err instanceof ApiError ? err.message : 'Unable to verify email link.');
      })
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <AuthShell
      portalTitle="Account Verification"
      portalSubtitle="Confirming your institutional email ownership and account approval standing in the Metro Dumaguete College system."
    >
      <div className="flex items-center gap-3 pb-5 border-b border-slate-100">
        <MdcCrest size={44} />
        <div>
          <span className="text-xs font-semibold text-[#0e6df3]">MDC Verification</span>
          <h2 className="text-xl font-bold text-[#062558]">Email Verification Status</h2>
        </div>
      </div>

      {loading ? (
        <div className="py-10 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-[#0e6df3]" />
          <span className="text-sm">Verifying email token...</span>
        </div>
      ) : error ? (
        <div className="mt-6 space-y-4">
          <div className="rounded-xl bg-red-50 border border-red-200 p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-red-800">
              <p className="font-semibold">Verification Failed</p>
              <p className="mt-1">{error}</p>
            </div>
          </div>
          <Link
            to="/login"
            className="block w-full text-center rounded-lg bg-[#0e6df3] hover:bg-[#0a58ca] text-white font-semibold py-2.5 px-4 text-sm transition-colors"
          >
            Return to Sign In
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-emerald-950">
              <p className="font-semibold">Email Verification Complete</p>
              <p className="mt-1">
                {verified
                  ? 'Your email address has been successfully verified in the MDC CGMS database.'
                  : 'Your account verification is confirmed.'}
              </p>
            </div>
          </div>

          {accountStatus === 'pending' && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3 text-xs text-amber-900">
              <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Your registration is still awaiting final approval from the MDC System Administrator. Once approved, you will be able to access your portal.
              </span>
            </div>
          )}

          <div className="space-y-2">
            <Link
              to="/login"
              className="block w-full text-center rounded-lg bg-[#0e6df3] hover:bg-[#0a58ca] text-white font-semibold py-2.5 px-4 text-sm transition-colors"
            >
              Proceed to Student Login
            </Link>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <Link
                to="/faculty/login"
                className="text-center rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:text-[#0e6df3] text-slate-700 font-semibold py-2 px-3 transition-colors"
              >
                Faculty Login
              </Link>
              <Link
                to="/registrar/login"
                className="text-center rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:text-[#0e6df3] text-slate-700 font-semibold py-2 px-3 transition-colors"
              >
                Registrar Login
              </Link>
            </div>
          </div>
        </div>
      )}
    </AuthShell>
  );
}
