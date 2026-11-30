import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ClipboardCheck,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { PasswordStrengthMeter } from '../../components/PasswordStrengthMeter';
import { RegistrationShell, type RegistrationFeatureCard } from '../../components/RegistrationShell';
import { ApiError, apiFetch } from '../../services/api';
import {
  COURSES_LIST,
  YEAR_LEVELS,
  studentRegistrationSchema,
} from '../../shared/validation';

const INPUT_BASE_CLASS =
  'w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#172B4D] placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2';
const INPUT_NORMAL_CLASS =
  'border-[#DCE4EF] focus:border-[#1264ED] focus:ring-[#1264ED]/20';
const INPUT_ERROR_CLASS =
  'border-red-400 focus:border-red-500 focus:ring-red-200';

const STUDENT_REGISTRATION_FEATURES: RegistrationFeatureCard[] = [
  {
    icon: ShieldCheck,
    iconContainerClass: 'bg-[#D9A928]/15 border-[#D9A928]/30',
    iconClass: 'text-[#D9A928]',
    title: 'Verified Student Access',
    description:
      'Protected student accounts verified by the MDC System Administrator prior to portal activation.',
  },
  {
    icon: ClipboardCheck,
    iconContainerClass: 'bg-sky-400/15 border-sky-300/30',
    iconClass: 'text-sky-300',
    title: 'Transparent Grade & GWA Records',
    description:
      'Review official Prelim, Midterm, and Final grades alongside unit-weighted Philippine GWA standing.',
  },
  {
    icon: GraduationCap,
    iconContainerClass: 'bg-emerald-400/15 border-emerald-300/30',
    iconClass: 'text-emerald-300',
    title: 'College Academic Programs',
    description:
      'Enroll under BSCS, BSIT, BSBA, or BSTM and track semester-by-semester academic progress.',
  },
];

export function StudentRegistrationPage() {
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
    courseCode: 'BSCS' as 'BSCS' | 'BSIT' | 'BSBA' | 'BSTM',
    yearLevel: '1st Year' as '1st Year' | '2nd Year' | '3rd Year' | '4th Year',
    sectionPreference: '',
    username: '',
    password: '',
    confirmPassword: '',
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setFieldErrors({});

    const parsed = studentRegistrationSchema.safeParse({
      ...form,
      role: 'student',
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
      }>('/api/auth/register/student', {
        method: 'POST',
        body: JSON.stringify(parsed.data),
      });

      navigate('/account/pending', {
        state: {
          fullName: `${parsed.data.firstName} ${parsed.data.lastName}`,
          role: 'student',
          institutionalId: res.institutionalId,
          email: parsed.data.email,
          courseCode: parsed.data.courseCode,
          yearLevel: parsed.data.yearLevel,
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
        setError('Student registration submission failed. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RegistrationShell
      heroTitle="Your Academic Journey Starts Here."
      heroSubtitle="Create your Metro Dumaguete College Student Portal account to access verified grades, enrolled subject loads, and official academic records."
      features={STUDENT_REGISTRATION_FEATURES}
      cardEyebrow="MDC Student Enrollment"
      cardTitle="Student Registration"
      cardDescription="Complete your student enrollment details below. Submitted accounts require email verification and System Administrator approval before Student Portal access is activated."
      signInPath="/login"
      signInLabel="Back to Student Login"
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
                htmlFor="stud-firstName"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                First Name <span className="text-red-500">*</span>
              </label>
              <input
                id="stud-firstName"
                type="text"
                required
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                placeholder="Juan"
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
                htmlFor="stud-middleName"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Middle Name
              </label>
              <input
                id="stud-middleName"
                type="text"
                value={form.middleName}
                onChange={(e) => setForm({ ...form, middleName: e.target.value })}
                placeholder="Santos"
                className={`${INPUT_BASE_CLASS} ${INPUT_NORMAL_CLASS}`}
              />
            </div>

            <div>
              <label
                htmlFor="stud-lastName"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Last Name <span className="text-red-500">*</span>
              </label>
              <input
                id="stud-lastName"
                type="text"
                required
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                placeholder="Dela Cruz"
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
                htmlFor="stud-dob"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Date of Birth <span className="text-red-500">*</span>
              </label>
              <input
                id="stud-dob"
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
                htmlFor="stud-gender"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Gender <span className="text-red-500">*</span>
              </label>
              <select
                id="stud-gender"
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
                htmlFor="stud-contact"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Contact Number <span className="text-red-500">*</span>
              </label>
              <input
                id="stud-contact"
                type="tel"
                required
                value={form.contactNumber}
                onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
                placeholder="0917 123 4567"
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
              htmlFor="stud-email"
              className="block text-xs font-semibold text-[#172B4D] mb-1.5"
            >
              Gmail / Email Address <span className="text-red-500">*</span>
            </label>
            <input
              id="stud-email"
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

        {/* Section B: Student Academic Information */}
        <section className="space-y-3.5">
          <h3 className="text-[15px] font-bold text-[#092653] pb-2 border-b border-[#DCE4EF]">
            2. Student Academic Information
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="stud-studentId"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Student ID <span className="text-red-500">*</span>
              </label>
              <input
                id="stud-studentId"
                type="text"
                required
                value={form.institutionalId}
                onChange={(e) => setForm({ ...form, institutionalId: e.target.value })}
                placeholder="e.g., 2025-0010"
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
                htmlFor="stud-course"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Course / Program <span className="text-red-500">*</span>
              </label>
              <select
                id="stud-course"
                value={form.courseCode}
                onChange={(e) =>
                  setForm({
                    ...form,
                    courseCode: e.target.value as 'BSCS' | 'BSIT' | 'BSBA' | 'BSTM',
                  })
                }
                className={`${INPUT_BASE_CLASS} ${INPUT_NORMAL_CLASS}`}
              >
                {COURSES_LIST.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} – {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="stud-yearLevel"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Year Level <span className="text-red-500">*</span>
              </label>
              <select
                id="stud-yearLevel"
                value={form.yearLevel}
                onChange={(e) =>
                  setForm({
                    ...form,
                    yearLevel: e.target.value as
                      | '1st Year'
                      | '2nd Year'
                      | '3rd Year'
                      | '4th Year',
                  })
                }
                className={`${INPUT_BASE_CLASS} ${INPUT_NORMAL_CLASS}`}
              >
                {YEAR_LEVELS.map((yl) => (
                  <option key={yl} value={yl}>
                    {yl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="stud-section"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Section (if assigned)
              </label>
              <input
                id="stud-section"
                type="text"
                value={form.sectionPreference}
                onChange={(e) => setForm({ ...form, sectionPreference: e.target.value })}
                placeholder="e.g., BSCS 1A (verified by Admin)"
                className={`${INPUT_BASE_CLASS} ${INPUT_NORMAL_CLASS}`}
              />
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
              htmlFor="stud-username"
              className="block text-xs font-semibold text-[#172B4D] mb-1.5"
            >
              Username <span className="text-red-500">*</span>
            </label>
            <input
              id="stud-username"
              type="text"
              required
              autoComplete="username"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="e.g., jdelacruz2025"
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
                htmlFor="stud-password"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="stud-password"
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
                htmlFor="stud-confirmPassword"
                className="block text-xs font-semibold text-[#172B4D] mb-1.5"
              >
                Confirm Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="stud-confirmPassword"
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
          <span>{submitting ? 'Submitting Student Registration...' : 'Submit Student Registration'}</span>
        </button>
      </form>
    </RegistrationShell>
  );
}
