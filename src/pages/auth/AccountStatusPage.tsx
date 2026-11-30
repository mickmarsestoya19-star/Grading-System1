import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Ban, Clock, ShieldAlert, XCircle } from 'lucide-react';
import { AuthShell } from '../../components/AuthShell';
import { MdcCrest } from '../../components/MdcLogo';
import { useAuth } from '../../context/AuthContext';

const STATE_DETAILS: Record<
  string,
  {
    title: string;
    badge: string;
    tone: 'red' | 'amber' | 'slate';
    description: string;
    guidance: string;
  }
> = {
  rejected: {
    title: 'Registration Declined',
    badge: 'Status: Rejected',
    tone: 'red',
    description:
      'Your institutional registration request was reviewed and rejected by the Metro Dumaguete College System Administrator.',
    guidance:
      'Please verify your Student or Employee ID and contact the MDC Registrar or System Administrator if you believe this was in error.',
  },
  suspended: {
    title: 'Account Suspended',
    badge: 'Status: Suspended',
    tone: 'red',
    description:
      'Access for this account has been temporarily disabled by an authorized System Administrator.',
    guidance:
      'Protected portal sessions have been revoked. Contact the MDC Administration Office for reinstatement.',
  },
  inactive: {
    title: 'Account Inactive',
    badge: 'Status: Inactive',
    tone: 'amber',
    description:
      'This account is currently marked inactive and is not authorized to access MDC portals.',
    guidance:
      'Contact the MDC System Administrator to reactivate your account credentials.',
  },
  'session-expired': {
    title: 'Session Expired',
    badge: 'Security Timeout',
    tone: 'amber',
    description:
      'Your authenticated session has expired or was invalidated for security.',
    guidance:
      'Please sign in again with your MDC credentials to resume your session.',
  },
  unauthorized: {
    title: 'Unauthorized Access (403)',
    badge: 'Access Restricted',
    tone: 'red',
    description:
      'Your current account role does not have permission to view or modify the requested portal or resource.',
    guidance:
      'Role-based access controls are strictly enforced by the server. Return to your assigned portal or sign in with an authorized account.',
  },
};

export function AccountStatusPage() {
  const [searchParams] = useSearchParams();
  const stateKey = searchParams.get('state') || 'unauthorized';
  const info = STATE_DETAILS[stateKey] || STATE_DETAILS.unauthorized;
  const { user, logoutUser } = useAuth();

  const homeByRole = user
    ? {
        administrator: '/admin/dashboard',
        faculty: '/faculty/dashboard',
        registrar: '/registrar/dashboard',
        student: '/student/dashboard',
      }[user.role]
    : '/login';

  const Icon =
    stateKey === 'rejected'
      ? XCircle
      : stateKey === 'suspended'
        ? Ban
        : stateKey === 'session-expired'
          ? Clock
          : stateKey === 'unauthorized'
            ? ShieldAlert
            : AlertTriangle;

  const boxStyle =
    info.tone === 'red'
      ? 'bg-red-50 border-red-200 text-red-900'
      : 'bg-amber-50 border-amber-200 text-amber-950';

  return (
    <AuthShell
      portalTitle="Institutional Access Notice"
      portalSubtitle="Metro Dumaguete College enforces strict account status verification and role-based access control across every portal."
    >
      <div className="flex items-center gap-3 pb-5 border-b border-slate-100">
        <MdcCrest size={44} />
        <div>
          <span className="text-xs font-semibold text-red-600">{info.badge}</span>
          <h2 className="text-xl font-bold text-[#062558]">{info.title}</h2>
        </div>
      </div>

      <div className="mt-6 space-y-4">
        <div className={`rounded-xl border p-4 flex items-start gap-3 ${boxStyle}`}>
          <Icon className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm leading-relaxed">
            <p className="font-semibold">{info.title}</p>
            <p className="mt-1">{info.description}</p>
          </div>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">{info.guidance}</p>

        <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
          {user && user.status === 'approved' ? (
            <Link
              to={homeByRole}
              className="flex-1 text-center rounded-lg bg-[#0e6df3] hover:bg-[#0a58ca] text-white font-semibold py-2.5 px-4 text-xs sm:text-sm transition-colors"
            >
              Return to My Dashboard
            </Link>
          ) : (
            <Link
              to="/login"
              className="flex-1 text-center rounded-lg bg-[#0e6df3] hover:bg-[#0a58ca] text-white font-semibold py-2.5 px-4 text-xs sm:text-sm transition-colors"
            >
              Sign In
            </Link>
          )}
          {user && (
            <button
              type="button"
              onClick={() => void logoutUser()}
              className="flex-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold py-2.5 px-4 text-xs sm:text-sm transition-colors cursor-pointer"
            >
              Sign Out
            </button>
          )}
        </div>
      </div>
    </AuthShell>
  );
}
