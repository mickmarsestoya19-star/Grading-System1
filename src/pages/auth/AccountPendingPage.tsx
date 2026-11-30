import { Link, useLocation } from 'react-router-dom';
import { Clock, CheckCircle2, MailCheck, ShieldCheck } from 'lucide-react';
import { AuthShell } from '../../components/AuthShell';
import { MdcCrest } from '../../components/MdcLogo';

interface PendingState {
  fullName?: string;
  role?: 'student' | 'faculty';
  institutionalId?: string;
  email?: string;
  courseCode?: string;
  yearLevel?: string;
  department?: string;
  emailVerificationLink?: string;
}

export function AccountPendingPage() {
  const location = useLocation();
  const state = (location.state || {}) as PendingState;

  return (
    <AuthShell
      portalTitle="Registration Pending Approval"
      portalSubtitle="Your account registration has been recorded in the Metro Dumaguete College database and queued for Administrator verification."
    >
      <div className="flex items-center gap-3 pb-5 border-b border-slate-100">
        <MdcCrest size={44} />
        <div>
          <span className="text-xs font-semibold text-amber-600">Status: Pending Review</span>
          <h2 className="text-xl font-bold text-[#062558]">Account Pending Approval</h2>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
          <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-amber-950 leading-relaxed">
            <p className="font-semibold">Awaiting Administrator Verification</p>
            <p className="mt-1">
              Protected dashboards remain restricted until an MDC System Administrator reviews and approves your institutional registration.
            </p>
          </div>
        </div>

        {state.fullName && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs">
            <p className="font-bold text-[#062558] text-sm">Submitted Registration Summary</p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <span className="text-slate-500">Applicant</span>
                <p className="font-semibold text-slate-900">{state.fullName}</p>
              </div>
              <div>
                <span className="text-slate-500">Institutional ID</span>
                <p className="font-semibold font-mono-num text-slate-900">{state.institutionalId}</p>
              </div>
              <div>
                <span className="text-slate-500">Requested Role</span>
                <p className="font-semibold capitalize text-slate-900">{state.role}</p>
              </div>
              <div>
                <span className="text-slate-500">Assignment</span>
                <p className="font-semibold text-slate-900">
                  {state.courseCode ? `${state.courseCode} · ${state.yearLevel}` : state.department}
                </p>
              </div>
            </div>
          </div>
        )}

        {state.emailVerificationLink && (
          <div className="rounded-xl bg-blue-50 border border-blue-200 p-4 space-y-2 text-xs text-blue-950">
            <div className="flex items-center gap-2 font-semibold">
              <MailCheck className="w-4 h-4 text-[#0e6df3]" />
              <span>Email Verification Step</span>
            </div>
            <p className="leading-relaxed">
              Verify your email address while your registration is under administrator review:
            </p>
            <Link
              to={state.emailVerificationLink}
              className="inline-flex items-center gap-1.5 font-semibold text-[#0e6df3] hover:underline"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Verify Email Address Now</span>
            </Link>
          </div>
        )}

        <div className="space-y-2.5 pt-1 text-xs text-slate-600">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#0e6df3] shrink-0 mt-0.5" />
            <span>The System Administrator verifies your Student ID or Employee ID against institutional records.</span>
          </div>
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              Once approved, sign in via your dedicated{' '}
              {state.role === 'faculty' ? 'Faculty Portal Login' : 'Student Portal Login'} to access your dashboard.
            </span>
          </div>
        </div>

        <div className="pt-3 flex flex-col sm:flex-row gap-2.5">
          <Link
            to={state.role === 'faculty' ? '/faculty/login' : '/login'}
            className="flex-1 text-center rounded-lg bg-[#0e6df3] hover:bg-[#0a58ca] text-white font-semibold py-2.5 px-4 text-xs sm:text-sm transition-colors"
          >
            {state.role === 'faculty' ? 'Go to Faculty Login' : 'Go to Student Login'}
          </Link>
          <Link
            to={state.role === 'faculty' ? '/register/faculty' : '/register/student'}
            className="flex-1 text-center rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold py-2.5 px-4 text-xs sm:text-sm transition-colors"
          >
            New Registration
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}
