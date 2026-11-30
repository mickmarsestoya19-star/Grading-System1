import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BookOpenCheck,
  Calculator,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Send,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { PasswordStrengthMeter } from '../../components/PasswordStrengthMeter';
import { RegistrationShell, type RegistrationFeatureCard } from '../../components/RegistrationShell';
import { ApiError, apiFetch } from '../../services/api';
import {
  ACADEMIC_POSITIONS,
  DEPARTMENTS,
  facultyRegistrationSchema,
} from '../../shared/validation';
import heroFacultyImg from '../../assets/images/hero_faculty_portal_1796036542599.jpg';

const INPUT_BASE_CLASS =
  'w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#172B4D] placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2';
const INPUT_NORMAL_CLASS =
  'border-[#DCE4EF] focus:border-[#1264ED] focus:ring-[#1264ED]/20';
const INPUT_ERROR_CLASS =
  'border-red-400 focus:border-red-500 focus:ring-red-200';

const FACULTY_REGISTRATION_FEATURES: RegistrationFeatureCard[] = [
  {
    icon: ShieldCheck,
    iconContainerClass: 'bg-[#D9A928]/15 border-[#D9A928]/30',
    iconClass: 'text-[#D9A928]',
    title: 'Administrator Verification & Approval',
    description:
      'All faculty registrations remain pending until reviewed and approved by an MDC System Administrator.',
  },
  {
    icon: Calculator,
    iconContainerClass: 'bg-sky-400/15 border-sky-300/30',
    iconClass: 'text-sky-300',
    title: 'Class Roster & Grade Encoding',
    description:
      'Manage assigned subject rosters and encode Prelim, Midterm, and Final grades with 30/30/40 weighting.',
  },
  {
    icon: Send,
    iconContainerClass: 'bg-emerald-400/15 border-emerald-300/30',
    iconClass: 'text-emerald-300',
    title: 'Registrar Grade Verification Pipeline',
    description:
      'Submit finalized class grade sheets directly to the Office of the College Registrar for audit.',
  },
];

export function FacultyRegistrationPage() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [form, setForm] = useState({
    firstName: '',
    middleName: '',
    lastName: '',
    dateOfBirth: '',
    gender: 'Male' as 'Male' | 'Female' | 'Prefer not to say',
    contactNumber: '',
    email: '',
    institutionalId: '',
    department: DEPARTMENTS[0] as string,
    positionTitle: ACADEMIC_POSITIONS[0] as string,
    institutionalEmail: '',
    username: '',
    password: '',
    confirmPassword: '',
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setFieldErrors({});

    const parsed = facultyRegistrationSchema.safeParse({
      ...form,
      role: 'faculty',
    });

    if (!parsed.success) {
      const map: Record<string, string> = {};
      parsed.error.issues.forEach((issue) => {
        const key = String(issue.path[0] || 'form');
        if (!map[key]) map[key] = issue.message;
      });
      setFieldErrors(map);
      setError(parsed.error.issues[0]?.message || 'Please review the highlighted fields.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{
        message: string;
        institutionalId: string;
        emailVerificationLink?: string;
      }>('/api/auth/register/faculty', {
        method: 'POST',
        body: JSON.stringify(parsed.data),
      });

      navigate('/account/pending', {
        state: {
          fullName: `${parsed.data.firstName} ${parsed.data.lastName}`,
          role: 'faculty',
          institutionalId: res.institutionalId,
          email: parsed.data.email,
          department: parsed.data.department,
          emailVerificationLink: res.emailVerificationLink,
        },
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.field) {
          setFieldErrors({ [err.field]: err.message });
        }
      } else {
        setError('Faculty registration submission failed. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RegistrationShell
      heroTitle="Faculty Portal Onboarding & Access."
      heroSubtitle="Apply for your Metro Dumaguete College Faculty account to manage assigned classes, encode student grades, and submit verified grade sheets."
      heroBackgroundUrl={heroFacultyImg}
      features={FACULTY_REGISTRATION_FEATURES}
      cardEyebrow="MDC Faculty Onboarding"
      cardTitle="Faculty Registration"
      cardDescription="Submit your instructor credentials for institutional verification. Faculty accounts remain pending until approved by an MDC System Administrator."
      signInPath="/faculty/login"
      signInLabel="Back to Faculty Login"
    >
      <form onSubmit={handleSubmit} className="mt-6 space-y-6" noValidate>
        {error && (
          <div
            className="flex items-start gap-2.5 rounded-lg bg-red-50 border border-red-200 p-3.5 text-xs text-red-700"
            role="alert"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Section A: Personal Information */}
        <section className="space-y-3.5">
          <h3 className="text-[15px] font-bold text-[#092653] pb-2 border-b border-[#DCE4EF]">
            1. Personal Information
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div>
              <label
                htmlFor="fac-firstName"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                First Name <span className="text-red-500">*</span>
              </label>
              <input
                id="fac-firstName"
                type="text"
                required
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                placeholder="Maria"
                aria-invalid={Boolean(fieldErrors.firstName)}
                className={`${INPUT_BASE_CLASS} ${
                  fieldErrors.firstName ? INPUT_ERROR_CLASS : INPUT_NORMAL_CLASS
                }`}
              />
              {fieldErrors.firstName && (
                <p className="text-[11px] text-red-600 mt-1">{fieldErrors.firstName}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="fac-middleName"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Middle Name
              </label>
              <input
                id="fac-middleName"
                type="text"
                value={form.middleName}
                onChange={(e) => setForm({ ...form, middleName: e.target.value })}
                placeholder="Clara"
                className={`${INPUT_BASE_CLASS} ${INPUT_NORMAL_CLASS}`}
              />
            </div>

            <div>
              <label
                htmlFor="fac-lastName"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Last Name <span className="text-red-500">*</span>
              </label>
              <input
                id="fac-lastName"
                type="text"
                required
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                placeholder="Reyes"
                aria-invalid={Boolean(fieldErrors.lastName)}
                className={`${INPUT_BASE_CLASS} ${
                  fieldErrors.lastName ? INPUT_ERROR_CLASS : INPUT_NORMAL_CLASS
                }`}
              />
              {fieldErrors.lastName && (
                <p className="text-[11px] text-red-600 mt-1">{fieldErrors.lastName}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div>
              <label
                htmlFor="fac-dob"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Date of Birth <span className="text-red-500">*</span>
              </label>
              <input
                id="fac-dob"
                type="date"
                required
                value={form.dateOfBirth}
                onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                aria-invalid={Boolean(fieldErrors.dateOfBirth)}
                className={`${INPUT_BASE_CLASS} ${
                  fieldErrors.dateOfBirth ? INPUT_ERROR_CLASS : INPUT_NORMAL_CLASS
                }`}
              />
              {fieldErrors.dateOfBirth && (
                <p className="text-[11px] text-red-600 mt-1">{fieldErrors.dateOfBirth}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="fac-gender"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Gender <span className="text-red-500">*</span>
              </label>
              <select
                id="fac-gender"
                value={form.gender}
                onChange={(e) =>
                  setForm({
                    ...form,
                    gender: e.target.value as 'Male' | 'Female' | 'Prefer not to say',
                  })
                }
                className={`${INPUT_BASE_CLASS} ${INPUT_NORMAL_CLASS}`}
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="fac-contact"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Contact Number <span className="text-red-500">*</span>
              </label>
              <input
                id="fac-contact"
                type="tel"
                required
                value={form.contactNumber}
                onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
                placeholder="0917 987 6543"
                aria-invalid={Boolean(fieldErrors.contactNumber)}
                className={`${INPUT_BASE_CLASS} ${
                  fieldErrors.contactNumber ? INPUT_ERROR_CLASS : INPUT_NORMAL_CLASS
                }`}
              />
              {fieldErrors.contactNumber && (
                <p className="text-[11px] text-red-600 mt-1">{fieldErrors.contactNumber}</p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="fac-email"
              className="block text-xs font-semibold text-[#172B4D] mb-1.5"
            >
              Gmail / Email Address <span className="text-red-500">*</span>
            </label>
            <input
              id="fac-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="name@gmail.com"
              aria-invalid={Boolean(fieldErrors.email)}
              className={`${INPUT_BASE_CLASS} ${
                fieldErrors.email ? INPUT_ERROR_CLASS : INPUT_NORMAL_CLASS
              }`}
            />
            {fieldErrors.email && (
              <p className="text-[11px] text-red-600 mt-1">{fieldErrors.email}</p>
            )}
          </div>
        </section>

        {/* Section B: Faculty Information */}
        <section className="space-y-3.5">
          <h3 className="text-[15px] font-bold text-[#092653] pb-2 border-b border-[#DCE4EF]">
            2. Faculty Information
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="fac-facultyId"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Faculty ID <span className="text-[#64748B] font-normal">(if assigned)</span>
              </label>
              <input
                id="fac-facultyId"
                type="text"
                value={form.institutionalId}
                onChange={(e) => setForm({ ...form, institutionalId: e.target.value })}
                placeholder="e.g., FAC-2025-014 (optional)"
                aria-invalid={Boolean(fieldErrors.institutionalId)}
                className={`${INPUT_BASE_CLASS} font-mono-num ${
                  fieldErrors.institutionalId ? INPUT_ERROR_CLASS : INPUT_NORMAL_CLASS
                }`}
              />
              {fieldErrors.institutionalId && (
                <p className="text-[11px] text-red-600 mt-1">{fieldErrors.institutionalId}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="fac-department"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Department <span className="text-red-500">*</span>
              </label>
              <select
                id="fac-department"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                aria-invalid={Boolean(fieldErrors.department)}
                className={`${INPUT_BASE_CLASS} ${
                  fieldErrors.department ? INPUT_ERROR_CLASS : INPUT_NORMAL_CLASS
                }`}
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
              {fieldErrors.department && (
                <p className="text-[11px] text-red-600 mt-1">{fieldErrors.department}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="fac-position"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Academic Position <span className="text-red-500">*</span>
              </label>
              <select
                id="fac-position"
                value={form.positionTitle}
                onChange={(e) => setForm({ ...form, positionTitle: e.target.value })}
                aria-invalid={Boolean(fieldErrors.positionTitle)}
                className={`${INPUT_BASE_CLASS} ${
                  fieldErrors.positionTitle ? INPUT_ERROR_CLASS : INPUT_NORMAL_CLASS
                }`}
              >
                {ACADEMIC_POSITIONS.map((pos) => (
                  <option key={pos} value={pos}>
                    {pos}
                  </option>
                ))}
              </select>
              {fieldErrors.positionTitle && (
                <p className="text-[11px] text-red-600 mt-1">{fieldErrors.positionTitle}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="fac-instEmail"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Institutional Email <span className="text-[#64748B] font-normal">(if different)</span>
              </label>
              <input
                id="fac-instEmail"
                type="email"
                value={form.institutionalEmail}
                onChange={(e) => setForm({ ...form, institutionalEmail: e.target.value })}
                placeholder="faculty.name@mdc.edu.ph"
                aria-invalid={Boolean(fieldErrors.institutionalEmail)}
                className={`${INPUT_BASE_CLASS} ${
                  fieldErrors.institutionalEmail ? INPUT_ERROR_CLASS : INPUT_NORMAL_CLASS
                }`}
              />
              {fieldErrors.institutionalEmail && (
                <p className="text-[11px] text-red-600 mt-1">{fieldErrors.institutionalEmail}</p>
              )}
            </div>
          </div>
        </section>

        {/* Section C: Account Credentials */}
        <section className="space-y-3.5">
          <h3 className="text-[15px] font-bold text-[#092653] pb-2 border-b border-[#DCE4EF]">
            3. Account Credentials
          </h3>

          <div>
            <label
              htmlFor="fac-username"
              className="block text-xs font-semibold text-[#172B4D] mb-1.5"
            >
              Username <span className="text-red-500">*</span>
            </label>
            <input
              id="fac-username"
              type="text"
              required
              autoComplete="username"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="e.g., mreyes.fac"
              aria-invalid={Boolean(fieldErrors.username)}
              className={`${INPUT_BASE_CLASS} ${
                fieldErrors.username ? INPUT_ERROR_CLASS : INPUT_NORMAL_CLASS
              }`}
            />
            {fieldErrors.username && (
              <p className="text-[11px] text-red-600 mt-1">{fieldErrors.username}</p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="fac-password"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="fac-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Min. 8 chars, mixed case + symbol"
                  aria-invalid={Boolean(fieldErrors.password)}
                  className={`${INPUT_BASE_CLASS} pr-10 ${
                    fieldErrors.password ? INPUT_ERROR_CLASS : INPUT_NORMAL_CLASS
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#172B4D] p-1 cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="text-[11px] text-red-600 mt-1">{fieldErrors.password}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="fac-confirmPassword"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Confirm Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="fac-confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={form.confirmPassword}
                  onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  placeholder="Re-enter password"
                  aria-invalid={Boolean(fieldErrors.confirmPassword)}
                  className={`${INPUT_BASE_CLASS} pr-10 ${
                    fieldErrors.confirmPassword ? INPUT_ERROR_CLASS : INPUT_NORMAL_CLASS
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#172B4D] p-1 cursor-pointer"
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              {fieldErrors.confirmPassword && (
                <p className="text-[11px] text-red-600 mt-1">{fieldErrors.confirmPassword}</p>
              )}
            </div>
          </div>

          <PasswordStrengthMeter password={form.password} />
        </section>

        <div className="flex items-start gap-2.5 rounded-lg bg-[#F5F7FB] border border-[#DCE4EF] p-3 text-xs text-[#475569] leading-relaxed">
          <Info className="w-4 h-4 text-[#1264ED] shrink-0 mt-0.5" />
          <span>
            Unapproved faculty accounts cannot access class rosters or grade encoding until verified and approved by an MDC System Administrator.
          </span>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#1264ED] hover:bg-[#0D4FC2] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-3 px-5 text-sm shadow-sm transition-colors cursor-pointer whitespace-nowrap min-h-[46px]"
        >
          {submitting ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          ) : (
            <UserCheck className="w-4 h-4 shrink-0" />
          )}
          <span>
            {submitting ? 'Submitting Faculty Registration...' : 'Submit Faculty Registration'}
          </span>
        </button>
      </form>
    </RegistrationShell>
  );
}
