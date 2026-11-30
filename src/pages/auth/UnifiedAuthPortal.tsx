import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  BookOpenCheck,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Eye,
  EyeOff,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Info,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Send,
  Shield,
  ShieldCheck,
  User,
  UserCog,
  UserPlus,
  Users,
} from 'lucide-react';
import { MdcPortalHeader, type AuthFeatureItem } from '../../components/AuthShell';
import { MdcCrest } from '../../components/MdcLogo';
import { PasswordStrengthMeter } from '../../components/PasswordStrengthMeter';
import { useAuth } from '../../context/AuthContext';
import { ApiError, apiFetch } from '../../services/api';
import {
  adminBootstrapSchema,
  loginSchema,
  registrarInviteAcceptSchema,
} from '../../shared/validation';
import heroFacultyImg from '../../assets/images/hero_faculty_portal_1796036542599.jpg';
import heroRegistrarImg from '../../assets/images/hero_registrar_portal_1796036542147.jpg';
import heroAdminImg from '../../assets/images/hero_admin_portal_1796036542584.jpg';

export type PortalRoleKey = 'student' | 'faculty' | 'registrar' | 'admin';

interface PortalDefinition {
  key: PortalRoleKey;
  route: string;
  cardTitle: string;
  cardDescription: string;
  cardFooterHint: string;
  cardCtaLabel: string;
  cardIcon: React.ComponentType<{ className?: string }>;
  roleLabel: string;
  loginTitle: string;
  loginSubtitle: string;
  identifierLabel: string;
  identifierPlaceholder: string;
  passwordPlaceholder: string;
  rememberStorageKey: string;
  heroHeading: string;
  heroDescription: string;
  heroBackgroundUrl: string;
  heroCardTitle: string;
  heroCardSubtitle: string;
  features: AuthFeatureItem[];
  accentButtonClass: string;
}

const PORTAL_DEFINITIONS: Record<PortalRoleKey, PortalDefinition> = {
  student: {
    key: 'student',
    route: '/login',
    cardTitle: 'Student Portal',
    cardDescription: 'Access grades, enrollment records, and academic history.',
    cardFooterHint: 'Sign In · Create Student Account',
    cardCtaLabel: 'Open Student Portal',
    cardIcon: GraduationCap,
    roleLabel: 'Student Portal',
    loginTitle: 'Student Sign In',
    loginSubtitle: 'Sign in with your Student ID or registered Gmail/email address.',
    identifierLabel: 'Student ID or Registered Email',
    identifierPlaceholder: 'e.g., 2025-0001 or name@gmail.com',
    passwordPlaceholder: 'Enter your password',
    rememberStorageKey: 'mdc_remember_student',
    heroHeading: 'Welcome to MDC Student Portal',
    heroDescription:
      'Review official Prelim, Midterm, and Final grades, inspect your current subject load, and track cumulative academic standing.',
    heroBackgroundUrl: '/assets/aistudio/image_8c79a603.png',
    heroCardTitle: 'Student Academic Portal',
    heroCardSubtitle: 'Metro Dumaguete College · Student Records',
    features: [
      {
        icon: Award,
        iconColorClass: 'text-amber-300',
        title: 'Academic Grades',
        description: 'View Prelim, Midterm, Final grades and unit-weighted Philippine GWA.',
      },
      {
        icon: BookOpen,
        iconColorClass: 'text-sky-300',
        title: 'Enrollment Records',
        description: 'Inspect enrolled subjects, unit loads, schedules, and section assignments.',
      },
      {
        icon: FileSpreadsheet,
        iconColorClass: 'text-emerald-300',
        title: 'Academic History',
        description: 'Access semester-by-semester official records protected by student ownership.',
      },
    ],
    accentButtonClass: 'bg-[#1264ED] hover:bg-[#0D4FC2]',
  },
  faculty: {
    key: 'faculty',
    route: '/faculty/login',
    cardTitle: 'Faculty Portal',
    cardDescription: 'Manage classes, student grades, and academic records.',
    cardFooterHint: 'Sign In · Request Faculty Account',
    cardCtaLabel: 'Open Faculty Portal',
    cardIcon: Users,
    roleLabel: 'Faculty Portal',
    loginTitle: 'Faculty Sign In',
    loginSubtitle: 'Sign in with your Faculty ID or registered Gmail/email address.',
    identifierLabel: 'Faculty ID or Registered Email',
    identifierPlaceholder: 'e.g., FAC-2025-001 or name@gmail.com',
    passwordPlaceholder: 'Enter your password',
    rememberStorageKey: 'mdc_remember_faculty',
    heroHeading: 'Welcome to MDC Faculty Portal',
    heroDescription:
      'Manage your assigned teaching loads, encode student grades with automated computation, and submit verified sheets to the Registrar.',
    heroBackgroundUrl: heroFacultyImg,
    heroCardTitle: 'Faculty Instruction & Grading',
    heroCardSubtitle: 'Metro Dumaguete College · Academic Faculty',
    features: [
      {
        icon: BookOpenCheck,
        iconColorClass: 'text-amber-300',
        title: 'Class Management',
        description: 'Review assigned subject loads and officially enrolled section rosters.',
      },
      {
        icon: Calculator,
        iconColorClass: 'text-sky-300',
        title: 'Grade Submission',
        description: 'Encode Prelim, Midterm, and Final scores with 30/30/40 computation.',
      },
      {
        icon: Send,
        iconColorClass: 'text-emerald-300',
        title: 'Student Academic Records',
        description: 'Submit finalized grade sheets directly to the Office of the Registrar.',
      },
    ],
    accentButtonClass: 'bg-[#1264ED] hover:bg-[#0D4FC2]',
  },
  registrar: {
    key: 'registrar',
    route: '/registrar/login',
    cardTitle: 'Registrar Portal',
    cardDescription: 'Manage student records, enrollment, and official academic documents.',
    cardFooterHint: 'Sign In · Invitation-Based Access',
    cardCtaLabel: 'Open Registrar Portal',
    cardIcon: ClipboardList,
    roleLabel: 'Registrar Portal',
    loginTitle: 'Registrar Sign In',
    loginSubtitle: 'Authorized access for Office of the College Registrar personnel.',
    identifierLabel: 'Registrar ID or Registered Email',
    identifierPlaceholder: 'e.g., REG-2025-001 or name@gmail.com',
    passwordPlaceholder: 'Enter registrar password',
    rememberStorageKey: 'mdc_remember_registrar',
    heroHeading: 'Welcome to MDC Registrar Portal',
    heroDescription:
      'Verify submitted class grade sheets, oversee official student enrollment records, and process Transcript of Records summaries.',
    heroBackgroundUrl: heroRegistrarImg,
    heroCardTitle: 'Office of the College Registrar',
    heroCardSubtitle: 'Metro Dumaguete College · Official Records',
    features: [
      {
        icon: Users,
        iconColorClass: 'text-amber-300',
        title: 'Student Records',
        description: 'Maintain verified student profiles, course enrollments, and standings.',
      },
      {
        icon: ClipboardCheck,
        iconColorClass: 'text-sky-300',
        title: 'Enrollment Management',
        description: 'Verify submitted faculty grade sheets or return items for correction.',
      },
      {
        icon: FileText,
        iconColorClass: 'text-emerald-300',
        title: 'Document Processing',
        description: 'Prepare official Transcript of Records (TOR) and institutional reports.',
      },
    ],
    accentButtonClass: 'bg-[#1264ED] hover:bg-[#0D4FC2]',
  },
  admin: {
    key: 'admin',
    route: '/admin/login',
    cardTitle: 'Administrator Portal',
    cardDescription: 'Manage users, system settings, and academic operations.',
    cardFooterHint: 'Sign In · Secure Provisioning',
    cardCtaLabel: 'Open Administrator Portal',
    cardIcon: ShieldCheck,
    roleLabel: 'Administrator Portal',
    loginTitle: 'Administrator Sign In',
    loginSubtitle: 'Restricted governance portal for authorized System Administrators.',
    identifierLabel: 'Administrator Email',
    identifierPlaceholder: 'admin@mdc.edu.ph or name@gmail.com',
    passwordPlaceholder: 'Enter administrator password',
    rememberStorageKey: 'mdc_remember_admin',
    heroHeading: 'Welcome to MDC Administration Portal',
    heroDescription:
      'Approve student and faculty registrations, issue Registrar invitations, configure academic terms, and monitor system audit logs.',
    heroBackgroundUrl: heroAdminImg,
    heroCardTitle: 'System Administration & Governance',
    heroCardSubtitle: 'Metro Dumaguete College · Security Control',
    features: [
      {
        icon: UserCog,
        iconColorClass: 'text-amber-300',
        title: 'User Management',
        description: 'Verify and approve pending registrations and provision Registrar access.',
      },
      {
        icon: Shield,
        iconColorClass: 'text-sky-300',
        title: 'System Administration',
        description: 'Configure academic years, semesters, programs, and grade locking.',
      },
      {
        icon: Activity,
        iconColorClass: 'text-emerald-300',
        title: 'Academic Monitoring',
        description: 'Audit sign-in history, access decisions, and institutional operations.',
      },
    ],
    accentButtonClass: 'bg-[#092653] hover:bg-[#073567]',
  },
};

const PORTAL_ORDER: PortalRoleKey[] = ['student', 'faculty', 'registrar', 'admin'];

interface ValidatedInvite {
  email: string;
  institutionalId: string;
  firstName: string;
  middleName: string;
  lastName: string;
  officeUnit: string;
  expiresAt: string;
}

interface UnifiedAuthPortalProps {
  initialPortal?: PortalRoleKey | null;
}

export function UnifiedAuthPortal({ initialPortal = null }: UnifiedAuthPortalProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, loginUser } = useAuth();

  const [selectedPortal, setSelectedPortal] = useState<PortalRoleKey | null>(initialPortal);

  // Sync component view whenever route changes (e.g. browser back/forward or header logo click)
  useEffect(() => {
    setSelectedPortal(initialPortal);
    setError('');
    setSuccessMessage('');
  }, [initialPortal, location.pathname]);

  // Bootstrap check for initial Administrator claim
  const [checkingBootstrap, setCheckingBootstrap] = useState(true);
  const [needsInitialAdminSetup, setNeedsInitialAdminSetup] = useState(false);

  // Shared login form state (keyed cleanly per portal on switch)
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Administrator bootstrap state
  const [setupForm, setSetupForm] = useState({
    firstName: 'System',
    middleName: '',
    lastName: 'Administrator',
    institutionalId: 'ADM-0001',
    username: 'admin',
    email: 'admin@mdc.edu.ph',
    password: '',
    confirmPassword: '',
    includeDemoAccounts: true,
  });
  const [showSetupPassword, setShowSetupPassword] = useState(false);

  // Registrar invitation activation state
  const inviteTokenFromQuery = searchParams.get('invite') || '';
  const [manualInviteMode, setManualInviteMode] = useState(false);
  const [manualTokenInput, setManualTokenInput] = useState('');
  const [activeInviteToken, setActiveInviteToken] = useState(inviteTokenFromQuery);
  const [checkingInvite, setCheckingInvite] = useState(false);
  const [validatedInvite, setValidatedInvite] = useState<ValidatedInvite | null>(null);
  const [inviteClaimForm, setInviteClaimForm] = useState({
    username: '',
    contactNumber: '',
    password: '',
    confirmPassword: '',
  });
  const [showInvitePassword, setShowInvitePassword] = useState(false);

  // Redirect already-authenticated approved users to their verified backend dashboard
  useEffect(() => {
    if (user && user.status === 'approved') {
      const dest: Record<string, string> = {
        administrator: '/admin/dashboard',
        faculty: '/faculty/dashboard',
        registrar: '/registrar/dashboard',
        student: '/student/dashboard',
      };
      navigate(dest[user.role] || '/student/dashboard', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    apiFetch<{ needsInitialAdminSetup: boolean }>('/api/auth/admin-bootstrap-status')
      .then((res) => setNeedsInitialAdminSetup(res.needsInitialAdminSetup))
      .catch(() => setNeedsInitialAdminSetup(false))
      .finally(() => setCheckingBootstrap(false));
  }, []);

  // Load remembered identifier whenever active portal changes
  useEffect(() => {
    if (!selectedPortal) return;
    const saved = localStorage.getItem(PORTAL_DEFINITIONS[selectedPortal].rememberStorageKey) || '';
    setIdentifier(saved);
    setRememberMe(Boolean(saved));
    setPassword('');
    setShowPassword(false);
    setError('');
  }, [selectedPortal]);

  // Sync URL invite query parameter into Registrar invitation flow
  useEffect(() => {
    if (inviteTokenFromQuery) {
      setSelectedPortal('registrar');
      setActiveInviteToken(inviteTokenFromQuery);
    }
  }, [inviteTokenFromQuery]);

  // Validate Registrar invitation token when present
  useEffect(() => {
    if (!activeInviteToken || selectedPortal !== 'registrar') {
      setValidatedInvite(null);
      return;
    }

    let cancelled = false;
    setCheckingInvite(true);
    setError('');

    apiFetch<{ invite: ValidatedInvite }>(
      `/api/auth/registrar-invite/validate?token=${encodeURIComponent(activeInviteToken.trim())}`
    )
      .then((res) => {
        if (!cancelled) {
          setValidatedInvite(res.invite);
          setManualInviteMode(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setValidatedInvite(null);
          setError(err instanceof ApiError ? err.message : 'Invitation link or token is invalid or expired.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setCheckingInvite(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeInviteToken, selectedPortal]);

  function openPortal(portalKey: PortalRoleKey) {
    setError('');
    setSuccessMessage('');
    setManualInviteMode(false);
    setSelectedPortal(portalKey);
    navigate(PORTAL_DEFINITIONS[portalKey].route);
  }

  function backToPortalSelection() {
    setError('');
    setSuccessMessage('');
    setManualInviteMode(false);
    setValidatedInvite(null);
    setActiveInviteToken('');
    setSelectedPortal(null);
    navigate('/');
  }

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || !selectedPortal) return;
    setError('');
    setSuccessMessage('');

    const def = PORTAL_DEFINITIONS[selectedPortal];
    const parsed = loginSchema.safeParse({ identifier, password, rememberMe });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || `Enter your credentials for ${def.roleLabel}.`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await loginUser(selectedPortal, parsed.data.identifier, parsed.data.password, rememberMe);
      if (rememberMe) {
        localStorage.setItem(def.rememberStorageKey, parsed.data.identifier);
      } else {
        localStorage.removeItem(def.rememberStorageKey);
      }
      navigate(res.redirectTo, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.accountStatus === 'pending') {
          navigate('/account/pending');
          return;
        }
        if (err.accountStatus && ['rejected', 'suspended', 'inactive'].includes(err.accountStatus)) {
          navigate(`/account/status?state=${err.accountStatus}`);
          return;
        }
        setError(err.message);
      } else {
        setError('Unable to reach the authentication service. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleBootstrapSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError('');

    const parsed = adminBootstrapSchema.safeParse(setupForm);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please check the administrator setup fields.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/admin-bootstrap', {
        method: 'POST',
        body: JSON.stringify(parsed.data),
      });
      setNeedsInitialAdminSetup(false);
      setIdentifier(parsed.data.email);
      setSuccessMessage(
        parsed.data.includeDemoAccounts
          ? 'Administrator plus sample Faculty (faculty@mdc.edu.ph), Registrar (registrar@mdc.edu.ph), and Student (juan.student@mdc.edu.ph) accounts created with your chosen password.'
          : res.message
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to initialize administrator account.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAcceptInvite(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || !activeInviteToken) return;
    setError('');

    const parsed = registrarInviteAcceptSchema.safeParse({
      token: activeInviteToken.trim(),
      ...inviteClaimForm,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please review the Registrar account activation fields.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string; email: string; institutionalId: string }>(
        '/api/auth/registrar-invite/accept',
        {
          method: 'POST',
          body: JSON.stringify(parsed.data),
        }
      );
      setValidatedInvite(null);
      setActiveInviteToken('');
      setManualTokenInput('');
      setInviteClaimForm({ username: '', contactNumber: '', password: '', confirmPassword: '' });
      setIdentifier(res.email || res.institutionalId);
      setSuccessMessage(res.message);
      setSearchParams({}, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to activate Registrar invitation.');
    } finally {
      setSubmitting(false);
    }
  }

  const activePortalDef = selectedPortal ? PORTAL_DEFINITIONS[selectedPortal] : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FB] text-[#172B4D]">
      <MdcPortalHeader />

      {!activePortalDef ? (
        /* ===================== 1. UNIFIED LANDING PAGE WITH MDC CAMPUS BANNER BACKGROUND ===================== */
        <main
          className="flex-1 relative flex flex-col justify-center overflow-hidden bg-[#092653]"
          style={{
            backgroundImage: "url('/assets/aistudio/image_8c33a4b4.png')",
            backgroundSize: 'cover',
            backgroundPosition: 'center center',
            backgroundRepeat: 'no-repeat',
          }}
        >
          {/* Measured Navy Scrim preserving MDC Campus II & students while guaranteeing WCAG AA+ legibility */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(118deg, rgba(9, 38, 83, 0.88) 0%, rgba(9, 38, 83, 0.68) 44%, rgba(18, 100, 237, 0.28) 76%, rgba(9, 38, 83, 0.72) 100%)',
            }}
          />

          <div className="relative z-10 w-full max-w-[1180px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 space-y-6">
            {/* Landing Header Block */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#93C5FD] drop-shadow-xs">
                  Metro Dumaguete College · Portal Gateway
                </p>
                <h1 className="mt-1.5 text-2xl sm:text-3xl lg:text-[36px] font-extrabold tracking-tight text-white drop-shadow-sm [text-wrap:balance]">
                  Welcome to MDC Portal
                </h1>
                <p className="mt-1.5 text-sm sm:text-[15px] text-blue-100/95 leading-relaxed drop-shadow-xs">
                  Select your Metro Dumaguete College portal below to sign in, manage academic records, or submit an account registration request.
                </p>
              </div>

              <div className="flex items-center gap-3 text-xs font-semibold text-white/95 shrink-0 drop-shadow-xs">
                <Link
                  to="/forgot-password"
                  className="text-[#F4C430] hover:text-white hover:underline whitespace-nowrap transition-colors"
                >
                  Forgot Password?
                </Link>
                <span aria-hidden="true" className="text-white/45">
                  ·
                </span>
                <Link
                  to="/account/status?state=unauthorized"
                  className="text-white/90 hover:text-white hover:underline whitespace-nowrap transition-colors"
                >
                  Account Assistance
                </Link>
              </div>
            </div>

            {/* First-Run Administrator Bootstrap Notice */}
            {!checkingBootstrap && needsInitialAdminSetup && (
              <div className="rounded-2xl bg-[#EAF2FF]/95 backdrop-blur-md border border-white/70 shadow-[0_12px_30px_-14px_rgba(9,38,83,0.4)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#1264ED] text-white flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-[#092653]">Initial System Setup Required</h2>
                    <p className="text-xs sm:text-[13px] text-slate-700 mt-0.5 leading-relaxed">
                      No System Administrator account exists yet. Open the Administrator Portal to configure the root administrator and optional sample accounts.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openPortal('admin')}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#092653] hover:bg-[#073567] text-white text-xs sm:text-[13px] font-semibold px-4 py-2.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[42px]"
                >
                  <span>Initialize Administrator</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Four Large Selectable Portal Cards */}
            <section
              aria-label="Select MDC Portal"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
            >
              {PORTAL_ORDER.map((key) => {
                const portal = PORTAL_DEFINITIONS[key];
                const Icon = portal.cardIcon;
                const isAdminCard = key === 'admin';

                return (
                  <button
                    key={portal.key}
                    type="button"
                    onClick={() => openPortal(portal.key)}
                    className="group text-left bg-white/95 backdrop-blur-md rounded-2xl border border-white/80 shadow-[0_14px_34px_-14px_rgba(9,38,83,0.42)] hover:bg-white hover:border-[#F4C430] hover:shadow-[0_18px_38px_-14px_rgba(9,38,83,0.55)] hover:-translate-y-0.5 transition-all duration-200 p-6 flex flex-col justify-between min-h-[250px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4C430]"
                  >
                    <div>
                      <div
                        className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors duration-200 ${
                          isAdminCard
                            ? 'bg-[#092653] text-white group-hover:bg-[#1264ED]'
                            : 'bg-[#EAF2FF] text-[#1264ED] group-hover:bg-[#1264ED] group-hover:text-white'
                        }`}
                      >
                        <Icon className="w-6 h-6" />
                      </div>

                      <h2 className="mt-5 text-lg font-bold text-[#092653] group-hover:text-[#1264ED] transition-colors">
                        {portal.cardTitle}
                      </h2>
                      <p className="mt-2 text-[13px] text-slate-600 leading-relaxed">
                        {portal.cardDescription}
                      </p>
                    </div>

                    <div className="mt-6 pt-4 border-t border-slate-100 space-y-2">
                      <p className="text-[11px] font-medium text-slate-500">
                        {portal.cardFooterHint}
                      </p>
                      <span className="inline-flex items-center justify-between w-full text-xs sm:text-[13px] font-bold text-[#1264ED] group-hover:text-[#092653]">
                        <span className="whitespace-nowrap">{portal.cardCtaLabel}</span>
                        <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </section>

            {/* Institutional System Highlights & Footer */}
            <section
              aria-label="MDC System Standards"
              className="bg-white/95 backdrop-blur-md rounded-2xl border border-white/80 shadow-[0_14px_34px_-16px_rgba(9,38,83,0.4)] p-6 sm:p-7"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#EAF2FF] text-[#1264ED] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-[13px] font-bold text-[#092653]">
                      Role-Based Access Control
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                      Each portal enforces strict server-side role verification, session checks, and account approval rules.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#EAF2FF] text-[#1264ED] flex items-center justify-center shrink-0">
                    <Users className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-[13px] font-bold text-[#092653]">
                      Gmail &amp; ID Authentication
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                      Sign in with your assigned institutional ID or registered Gmail/email address across any portal.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#EAF2FF] text-[#1264ED] flex items-center justify-center shrink-0">
                    <GraduationCap className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-[13px] font-bold text-[#092653]">
                      Academic Programs Supported
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                      BSCS, BSIT, BSBA, and BSTM grading, enrollment records, and official document workflows.
                    </p>
                  </div>
                </div>
              </div>

              <footer className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>© 2026 Metro Dumaguete College. All Rights Reserved.</span>
                <span>Excellence in Education, Building a Brighter Future</span>
              </footer>
            </section>
          </div>
        </main>
      ) : (
        <main
          className={`flex-1 relative flex flex-col justify-center overflow-hidden ${
            activePortalDef.key === 'student' ? 'bg-[#092653]' : 'bg-[#F5F7FB]'
          }`}
          style={
            activePortalDef.key === 'student'
              ? {
                  backgroundImage: "url('/assets/aistudio/image_8c79a603.png')",
                  backgroundSize: 'cover',
                  backgroundPosition: 'center center',
                  backgroundRepeat: 'no-repeat',
                }
              : undefined
          }
        >
          {activePortalDef.key === 'student' && (
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(175deg, rgba(9, 38, 83, 0.84) 0%, rgba(18, 100, 237, 0.28) 46%, rgba(7, 53, 103, 0.88) 100%)',
              }}
            />
          )}

          {/* ===================== 2. ROLE-SPECIFIC TWO-COLUMN LOGIN INTERFACE ===================== */}
          <div className="relative z-10 w-full max-w-[1180px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
            {/* Compact Top Navigation Bar: Back to Portal Selection + Quick Switch */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={backToPortalSelection}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[40px] ${
                  activePortalDef.key === 'student'
                    ? 'bg-white/95 backdrop-blur-md border border-white/80 text-[#092653] hover:bg-white hover:text-[#1264ED] shadow-sm'
                    : 'bg-white border border-[#E2E8F0] hover:border-[#1264ED] text-[#092653] hover:text-[#1264ED] shadow-xs'
                }`}
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Portal Selection</span>
              </button>

              <div
                role="tablist"
                aria-label="Switch Portal"
                className={`flex flex-wrap items-center gap-1 rounded-xl p-1 ${
                  activePortalDef.key === 'student'
                    ? 'bg-white/95 backdrop-blur-md border border-white/80 shadow-sm'
                    : 'bg-white border border-[#E2E8F0] shadow-xs'
                }`}
              >
                {PORTAL_ORDER.map((key) => {
                  const active = key === activePortalDef.key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => openPortal(key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? key === 'admin'
                            ? 'bg-[#092653] text-white'
                            : 'bg-[#1264ED] text-white'
                          : 'text-slate-600 hover:text-[#092653] hover:bg-slate-100'
                      }`}
                    >
                      {key === 'admin' ? 'Administrator' : key.charAt(0).toUpperCase() + key.slice(1)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Two-Column Login Card & Dynamic Role Hero */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* LEFT SIDE: White Login Form Card */}
              <section className="lg:col-span-5 flex flex-col">
                <div
                  className={`rounded-2xl p-6 sm:p-8 flex-1 flex flex-col justify-between ${
                    activePortalDef.key === 'student'
                      ? 'bg-white/95 backdrop-blur-md border border-white/80 shadow-[0_18px_40px_-14px_rgba(9,38,83,0.45)]'
                      : 'bg-white border border-[#E2E8F0] shadow-[0_12px_32px_-14px_rgba(9,38,83,0.14)]'
                  }`}
                >
                  <div>
                    {/* Brand & Role Title */}
                    <div className="text-center space-y-2 pb-5 border-b border-slate-100">
                      <div className="mx-auto w-14 h-14 rounded-2xl bg-[#EAF2FF] border border-[#1264ED]/20 flex items-center justify-center">
                        <MdcCrest size={42} />
                      </div>
                      <div>
                        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1264ED]">
                          <activePortalDef.cardIcon className="w-3.5 h-3.5" />
                          <span>{activePortalDef.roleLabel}</span>
                        </p>
                        <h1 className="text-xl sm:text-2xl font-bold text-[#092653] mt-0.5">
                          {activePortalDef.key === 'admin' && needsInitialAdminSetup
                            ? 'Initial Administrator Setup'
                            : activePortalDef.key === 'registrar' && validatedInvite
                              ? 'Activate Registrar Account'
                              : activePortalDef.loginTitle}
                        </h1>
                        <p className="text-xs text-slate-500 mt-1">
                          {activePortalDef.loginSubtitle}
                        </p>
                      </div>
                    </div>

                    {/* ADMIN FIRST-RUN SETUP FORM */}
                    {activePortalDef.key === 'admin' && checkingBootstrap ? (
                      <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-500">
                        <Loader2 className="w-6 h-6 animate-spin text-[#1264ED]" />
                        <span className="text-xs font-medium">Checking system initialization status...</span>
                      </div>
                    ) : activePortalDef.key === 'admin' && needsInitialAdminSetup ? (
                      <form onSubmit={handleBootstrapSubmit} className="mt-5 space-y-3.5">
                        <div className="rounded-xl bg-[#EAF2FF] border border-[#1264ED]/25 p-3.5 text-xs text-[#092653]">
                          <p className="font-semibold">First-Run Administrator Provisioning</p>
                          <p className="mt-1 leading-relaxed text-slate-700">
                            No administrator account exists yet. Create the initial System Administrator account below. Once completed, public setup locks automatically.
                          </p>
                        </div>

                        {error && (
                          <div
                            className="flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700"
                            role="alert"
                          >
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{error}</span>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-[#172B4D] mb-1">
                              First Name *
                            </label>
                            <input
                              type="text"
                              required
                              value={setupForm.firstName}
                              onChange={(e) => setSetupForm({ ...setupForm, firstName: e.target.value })}
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1264ED]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#172B4D] mb-1">
                              Last Name *
                            </label>
                            <input
                              type="text"
                              required
                              value={setupForm.lastName}
                              onChange={(e) => setSetupForm({ ...setupForm, lastName: e.target.value })}
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1264ED]"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-[#172B4D] mb-1">
                              Admin ID *
                            </label>
                            <input
                              type="text"
                              required
                              value={setupForm.institutionalId}
                              onChange={(e) =>
                                setSetupForm({ ...setupForm, institutionalId: e.target.value })
                              }
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-[#1264ED]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#172B4D] mb-1">
                              Username *
                            </label>
                            <input
                              type="text"
                              required
                              value={setupForm.username}
                              onChange={(e) => setSetupForm({ ...setupForm, username: e.target.value })}
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1264ED]"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#172B4D] mb-1">
                            Administrator Email *
                          </label>
                          <input
                            type="email"
                            required
                            value={setupForm.email}
                            onChange={(e) => setSetupForm({ ...setupForm, email: e.target.value })}
                            placeholder="admin@mdc.edu.ph or name@gmail.com"
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1264ED]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#172B4D] mb-1">
                            Password *
                          </label>
                          <div className="relative">
                            <input
                              type={showSetupPassword ? 'text' : 'password'}
                              required
                              value={setupForm.password}
                              onChange={(e) => setSetupForm({ ...setupForm, password: e.target.value })}
                              placeholder="Create a strong password"
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-[#1264ED]"
                            />
                            <button
                              type="button"
                              onClick={() => setShowSetupPassword(!showSetupPassword)}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                              aria-label={showSetupPassword ? 'Hide password' : 'Show password'}
                            >
                              {showSetupPassword ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                          <PasswordStrengthMeter password={setupForm.password} />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#172B4D] mb-1">
                            Confirm Password *
                          </label>
                          <input
                            type={showSetupPassword ? 'text' : 'password'}
                            required
                            value={setupForm.confirmPassword}
                            onChange={(e) =>
                              setSetupForm({ ...setupForm, confirmPassword: e.target.value })
                            }
                            placeholder="Re-enter password"
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1264ED]"
                          />
                        </div>

                        <label className="flex items-start gap-2.5 rounded-xl bg-[#F5F7FB] border border-[#E2E8F0] p-3 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={setupForm.includeDemoAccounts}
                            onChange={(e) =>
                              setSetupForm({ ...setupForm, includeDemoAccounts: e.target.checked })
                            }
                            className="mt-0.5 rounded border-slate-300 text-[#1264ED]"
                          />
                          <span>
                            <strong className="text-[#092653]">
                              Create sample Faculty, Registrar &amp; Student accounts
                            </strong>
                            <span className="block text-[11px] text-slate-500 mt-0.5">
                              Provisions <code className="font-mono-num">faculty@mdc.edu.ph</code>,{' '}
                              <code className="font-mono-num">registrar@mdc.edu.ph</code>, and{' '}
                              <code className="font-mono-num">juan.student@mdc.edu.ph</code> using this password.
                            </span>
                          </span>
                        </label>

                        <button
                          type="submit"
                          disabled={submitting}
                          className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#092653] hover:bg-[#073567] disabled:opacity-60 text-white font-semibold py-2.5 px-4 text-sm transition-colors cursor-pointer whitespace-nowrap min-h-[44px]"
                        >
                          {submitting ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Shield className="w-4 h-4" />
                          )}
                          <span>
                            {submitting ? 'Creating Administrator...' : 'Create Administrator Account'}
                          </span>
                        </button>
                      </form>
                    ) : activePortalDef.key === 'registrar' && checkingInvite ? (
                      <div className="py-12 flex flex-col items-center justify-center gap-2.5 text-slate-500">
                        <Loader2 className="w-6 h-6 animate-spin text-[#1264ED]" />
                        <span className="text-xs font-medium">Validating Registrar invitation...</span>
                      </div>
                    ) : activePortalDef.key === 'registrar' && validatedInvite ? (
                      /* REGISTRAR INVITATION ACTIVATION FORM */
                      <form onSubmit={handleAcceptInvite} className="mt-5 space-y-3.5">
                        <div className="rounded-xl bg-[#EAF2FF] border border-[#1264ED]/25 p-3.5 text-xs text-[#092653] space-y-1">
                          <p className="font-bold flex items-center gap-1.5">
                            <KeyRound className="w-3.5 h-3.5 text-[#1264ED]" />
                            <span>Official Registrar Invitation Verified</span>
                          </p>
                          <p className="text-slate-700">
                            {validatedInvite.firstName} {validatedInvite.lastName} ·{' '}
                            <span className="font-mono-num font-semibold">
                              {validatedInvite.institutionalId}
                            </span>{' '}
                            ({validatedInvite.email})
                          </p>
                        </div>

                        {error && (
                          <div
                            className="flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700"
                            role="alert"
                          >
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{error}</span>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-[#172B4D] mb-1">
                              Username *
                            </label>
                            <input
                              type="text"
                              required
                              value={inviteClaimForm.username}
                              onChange={(e) =>
                                setInviteClaimForm({ ...inviteClaimForm, username: e.target.value })
                              }
                              placeholder="e.g., reg.santos"
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1264ED]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#172B4D] mb-1">
                              Contact Number *
                            </label>
                            <input
                              type="text"
                              required
                              value={inviteClaimForm.contactNumber}
                              onChange={(e) =>
                                setInviteClaimForm({
                                  ...inviteClaimForm,
                                  contactNumber: e.target.value,
                                })
                              }
                              placeholder="0917 000 0000"
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1264ED]"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#172B4D] mb-1">
                            Password *
                          </label>
                          <div className="relative">
                            <input
                              type={showInvitePassword ? 'text' : 'password'}
                              required
                              value={inviteClaimForm.password}
                              onChange={(e) =>
                                setInviteClaimForm({ ...inviteClaimForm, password: e.target.value })
                              }
                              placeholder="Create a strong password"
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-[#1264ED]"
                            />
                            <button
                              type="button"
                              onClick={() => setShowInvitePassword(!showInvitePassword)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                              aria-label={showInvitePassword ? 'Hide password' : 'Show password'}
                            >
                              {showInvitePassword ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                          <PasswordStrengthMeter password={inviteClaimForm.password} />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#172B4D] mb-1">
                            Confirm Password *
                          </label>
                          <input
                            type={showInvitePassword ? 'text' : 'password'}
                            required
                            value={inviteClaimForm.confirmPassword}
                            onChange={(e) =>
                              setInviteClaimForm({
                                ...inviteClaimForm,
                                confirmPassword: e.target.value,
                              })
                            }
                            placeholder="Re-enter password"
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1264ED]"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={submitting}
                          className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#1264ED] hover:bg-[#0D4FC2] disabled:opacity-60 text-white font-semibold py-2.5 px-4 text-sm transition-colors cursor-pointer min-h-[44px]"
                        >
                          {submitting ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <FileCheck2 className="w-4 h-4" />
                          )}
                          <span>
                            {submitting ? 'Activating Account...' : 'Activate Registrar Account'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setValidatedInvite(null);
                            setActiveInviteToken('');
                            setSearchParams({}, { replace: true });
                          }}
                          className="w-full text-center text-xs font-semibold text-slate-500 hover:text-[#1264ED] py-1 cursor-pointer"
                        >
                          Back to Registrar Sign In
                        </button>
                      </form>
                    ) : (
                      /* STANDARD ROLE-SPECIFIC SIGN IN FORM */
                      <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
                        {successMessage && (
                          <div className="flex items-start gap-2.5 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">
                            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                            <span>{successMessage}</span>
                          </div>
                        )}

                        {error && (
                          <div
                            className="flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700"
                            role="alert"
                          >
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{error}</span>
                          </div>
                        )}

                        <div>
                          <label
                            htmlFor="portal-identifier"
                            className="block text-xs font-semibold text-[#172B4D] mb-1.5"
                          >
                            {activePortalDef.identifierLabel}
                          </label>
                          <div className="relative">
                            <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              id="portal-identifier"
                              type="text"
                              autoComplete="username"
                              value={identifier}
                              onChange={(e) => setIdentifier(e.target.value)}
                              placeholder={activePortalDef.identifierPlaceholder}
                              className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm text-[#172B4D] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1264ED] focus:border-transparent"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="portal-password"
                            className="block text-xs font-semibold text-[#172B4D] mb-1.5"
                          >
                            Password
                          </label>
                          <div className="relative">
                            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              id="portal-password"
                              type={showPassword ? 'text' : 'password'}
                              autoComplete="current-password"
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder={activePortalDef.passwordPlaceholder}
                              className="w-full rounded-xl border border-slate-300 pl-10 pr-11 py-2.5 text-sm text-[#172B4D] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1264ED] focus:border-transparent"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                              aria-label={showPassword ? 'Hide password' : 'Show password'}
                            >
                              {showPassword ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs pt-0.5">
                          <label className="flex items-center gap-2 text-slate-600 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={rememberMe}
                              onChange={(e) => setRememberMe(e.target.checked)}
                              className="rounded border-slate-300 text-[#1264ED] focus:ring-[#1264ED]"
                            />
                            <span>Remember Me</span>
                          </label>
                          <Link
                            to="/forgot-password"
                            className="font-semibold text-[#1264ED] hover:underline"
                          >
                            Forgot Password?
                          </Link>
                        </div>

                        <button
                          type="submit"
                          disabled={submitting}
                          className={`w-full flex items-center justify-center gap-2 rounded-xl ${activePortalDef.accentButtonClass} disabled:opacity-60 text-white font-semibold py-2.5 px-4 text-sm shadow-sm transition-colors cursor-pointer whitespace-nowrap min-h-[44px]`}
                        >
                          {submitting ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <LogIn className="w-4 h-4" />
                          )}
                          <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
                        </button>
                      </form>
                    )}
                  </div>

                  {/* Role-Specific Registration / Account Provisioning Footer */}
                  <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
                    {activePortalDef.key === 'student' && (
                      <Link
                        to="/register/student"
                        className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-[#F5F7FB] hover:bg-[#EAF2FF] hover:border-[#1264ED]/40 py-2.5 px-3 text-xs font-semibold text-[#092653] transition-colors whitespace-nowrap"
                      >
                        <UserPlus className="w-4 h-4 text-[#1264ED]" />
                        <span>Create Student Account</span>
                      </Link>
                    )}

                    {activePortalDef.key === 'faculty' && (
                      <div className="space-y-2.5">
                        <Link
                          to="/register/faculty"
                          className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-[#F5F7FB] hover:bg-[#EAF2FF] hover:border-[#1264ED]/40 py-2.5 px-3 text-xs font-semibold text-[#092653] transition-colors whitespace-nowrap"
                        >
                          <UserPlus className="w-4 h-4 text-[#1264ED]" />
                          <span>Request Faculty Account</span>
                        </Link>
                        <p className="text-[11px] text-slate-500 text-center">
                          Faculty registrations require verification and System Administrator approval.
                        </p>
                      </div>
                    )}

                    {activePortalDef.key === 'registrar' && !validatedInvite && (
                      <div className="space-y-2.5">
                        <div className="flex items-start gap-2.5 rounded-xl bg-[#F5F7FB] border border-[#E2E8F0] p-3 text-[11px] text-slate-600 leading-relaxed">
                          <Info className="w-4 h-4 text-[#1264ED] shrink-0 mt-0.5" />
                          <span>
                            Registrar accounts are provisioned by invitation from an authorized System Administrator. Unrestricted public registration is disabled.
                          </span>
                        </div>

                        {!manualInviteMode ? (
                          <button
                            type="button"
                            onClick={() => setManualInviteMode(true)}
                            className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-[#EAF2FF] hover:border-[#1264ED]/40 py-2 px-3 text-xs font-semibold text-[#092653] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-[#1264ED]" />
                            <span>Activate with Invitation Token</span>
                          </button>
                        ) : (
                          <div className="rounded-xl border border-slate-200 bg-[#F5F7FB] p-3 space-y-2">
                            <label className="block text-[11px] font-semibold text-[#092653]">
                              Paste Registrar Invitation Token
                            </label>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={manualTokenInput}
                                onChange={(e) => setManualTokenInput(e.target.value)}
                                placeholder="Paste token from administrator invite"
                                className="flex-1 min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#1264ED]"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  if (manualTokenInput.trim()) {
                                    setActiveInviteToken(manualTokenInput.trim());
                                  }
                                }}
                                className="rounded-lg bg-[#1264ED] hover:bg-[#0D4FC2] text-white text-xs font-semibold px-3 py-1.5 cursor-pointer whitespace-nowrap"
                              >
                                Verify
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {activePortalDef.key === 'admin' && !needsInitialAdminSetup && (
                      <div className="flex items-start gap-2.5 rounded-xl bg-[#F5F7FB] border border-[#E2E8F0] p-3 text-[11px] text-slate-600 leading-relaxed">
                        <Shield className="w-4 h-4 text-[#092653] shrink-0 mt-0.5" />
                        <span>
                          Administrator accounts are created strictly through secure system provisioning. Public registration is disabled.
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* RIGHT SIDE: Dynamic Role-Specific Blue Gradient Hero Panel */}
              <aside
                className={`lg:col-span-7 relative rounded-2xl overflow-hidden flex flex-col justify-between p-6 sm:p-8 lg:p-9 text-white ${
                  activePortalDef.key === 'student'
                    ? 'min-h-[340px] lg:min-h-[580px]'
                    : 'min-h-[440px] sm:min-h-[500px] lg:min-h-[580px] bg-gradient-to-br from-[#092653] via-[#1264ED] to-[#073567] shadow-[0_14px_36px_-14px_rgba(9,38,83,0.38)]'
                }`}
                style={
                  activePortalDef.key === 'student'
                    ? undefined
                    : {
                        backgroundImage: `url('${activePortalDef.heroBackgroundUrl}')`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center center',
                        backgroundRepeat: 'no-repeat',
                      }
                }
              >
                {/* Measured Navy-to-Royal Gradient Overlay for non-student boxed hero cards */}
                {activePortalDef.key !== 'student' && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(175deg, rgba(9, 38, 83, 0.86) 0%, rgba(18, 100, 237, 0.30) 46%, rgba(7, 53, 103, 0.90) 100%)',
                    }}
                  />
                )}

                {/* Upper Dynamic Welcome Heading & Description */}
                <div className="relative z-10 max-w-xl">
                  <p className="text-[11px] font-bold tracking-[0.16em] uppercase text-[#EAF2FF]/90">
                    Metro Dumaguete College · {activePortalDef.roleLabel}
                  </p>
                  <h2 className="mt-2.5 text-2xl sm:text-3xl lg:text-[34px] font-bold leading-[1.15] tracking-tight text-white drop-shadow-sm [text-wrap:balance]">
                    {activePortalDef.heroHeading}
                  </h2>
                  <p className="mt-3 text-sm sm:text-[15px] text-white/95 leading-relaxed max-w-lg drop-shadow-sm">
                    {activePortalDef.heroDescription}
                  </p>
                </div>

                {/* Bottom Dark Blue Information Card with Three Feature Highlights */}
                <div className="relative z-10 mt-24 sm:mt-32 rounded-xl bg-[#092653]/85 backdrop-blur-md border border-white/15 p-4 sm:p-5 space-y-4">
                  <div className="flex items-center gap-3 pb-3 border-b border-white/15">
                    <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
                      <activePortalDef.cardIcon className="w-5 h-5 text-white" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-200 truncate">
                        {activePortalDef.heroCardSubtitle}
                      </p>
                      <p className="text-sm font-bold text-white truncate">
                        {activePortalDef.heroCardTitle}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {activePortalDef.features.map((item) => {
                      const Icon = item.icon;
                      return (
                        <div key={item.title} className="flex items-start gap-2.5">
                          <Icon
                            className={`w-4 h-4 ${item.iconColorClass || 'text-amber-300'} shrink-0 mt-0.5`}
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white leading-snug">{item.title}</p>
                            <p className="text-[11px] text-blue-100/90 mt-0.5 leading-snug">
                              {item.description}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </main>
      )}
    </div>
  );
}
