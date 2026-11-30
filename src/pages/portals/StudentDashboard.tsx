import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  FileSpreadsheet,
  GraduationCap,
  History,
  LayoutDashboard,
  Lock,
  Megaphone,
  Printer,
  Star,
} from 'lucide-react';
import { PortalLayout, type SidebarNavItem } from '../../components/PortalLayout';
import { AccountSecurityView } from '../../components/AccountSecurityView';
import { useAuth } from '../../context/AuthContext';
import { ApiError, apiFetch } from '../../services/api';

interface StudentGradeRow {
  id: number;
  subject_code: string;
  subject_title: string;
  units: number;
  prelim: number | null;
  midterm: number | null;
  final: number | null;
  final_grade: number | null;
  equivalent_point: number | null;
  remarks: string;
  status: string;
  academic_year: string;
  semester_name: string;
}

interface StudentDashboardData {
  profile: {
    student_id: string;
    course_code: string;
    year_level: string;
    section_name: string;
    admission_status?: string;
  } | null;
  kpis: {
    gpa: number;
    gwa: number;
    unitsEnrolled: number;
    semesterLabel: string;
    academicYearLabel: string;
  };
  grades: StudentGradeRow[];
  announcements: Array<{ id: number; title: string; body: string; published_at: string }>;
}

const PH_GRADING_SCALE = [
  { range: '97 – 100', point: '1.00', desc: 'Excellent' },
  { range: '94 – 96', point: '1.25', desc: 'Superior' },
  { range: '91 – 93', point: '1.50', desc: 'Very Good' },
  { range: '88 – 90', point: '1.75', desc: 'Good' },
  { range: '85 – 87', point: '2.00', desc: 'Satisfactory' },
  { range: '82 – 84', point: '2.25', desc: 'Fairly Satisfactory' },
  { range: '79 – 81', point: '2.50', desc: 'Fair' },
  { range: '75 – 78', point: '2.75', desc: 'Passed' },
  { range: '70 – 74', point: '3.00', desc: 'Conditional' },
  { range: 'Below 70', point: '5.00', desc: 'Failed' },
];

export function StudentDashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [gradeFilter, setGradeFilter] = useState<'all' | 'graded' | 'pending'>('all');
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<StudentDashboardData>('/api/student/dashboard')
      .then(setData)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Unable to load student portal.'));
  }, []);

  const navItems: SidebarNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'enrollment', label: 'My Enrollment', icon: BookOpen },
    { id: 'grades', label: 'My Grades', icon: FileSpreadsheet },
    { id: 'gpa', label: 'GPA / GWA', icon: Award },
    { id: 'history', label: 'Academic History', icon: History },
    { id: 'announcements', label: 'Announcements', icon: Megaphone },
    { id: 'profile-security', label: 'My Profile & Security', icon: Lock, dividerBefore: true },
  ];

  const roleSubtitle = data?.profile ? `${data.profile.course_code} Student` : 'Student';
  const allGrades = data?.grades || [];
  const filteredGrades = allGrades.filter((g) => {
    if (gradeFilter === 'graded') return g.final_grade !== null;
    if (gradeFilter === 'pending') return g.final_grade === null;
    return true;
  });
  const gradedSubjects = allGrades.filter((g) => g.final_grade !== null && g.equivalent_point !== null);

  return (
    <PortalLayout
      portalSubtitle="Student Portal"
      roleLabel={roleSubtitle}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      showAcademicYearCard
      showCampusThumb
    >
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-xs text-red-700">{error}</div>
      )}

      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          {/* Welcome Campus Banner matching Reference 3 */}
          <div className="relative rounded-2xl overflow-hidden bg-[#062558] text-white p-6 flex flex-wrap items-center justify-between gap-4 shadow-sm">
            <img
              src="/src/assets/images/mdc_campus_banner_1795667061988.jpg"
              alt="MDC Campus"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-30"
            />
            <div
              className="absolute inset-0"
              style={{
                background: 'linear-gradient(90deg, rgba(6,37,88,0.92) 0%, rgba(14,109,243,0.72) 100%)',
              }}
            />
            <div className="relative z-10 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <GraduationCap className="w-7 h-7 text-white" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold">
                  Welcome back, {user?.firstName || 'Student'}!
                </h2>
                <p className="text-xs sm:text-sm text-blue-100 mt-0.5">
                  {data?.profile?.course_code || 'BSCS'} · {data?.profile?.year_level || '1st Year'} · Section{' '}
                  {data?.profile?.section_name || 'Assigned'} · Aim higher. Achieve more.
                </p>
              </div>
            </div>
            <div className="relative z-10 text-right hidden md:block">
              <p className="text-sm font-bold italic">“Excellence in Education, Building a Brighter Future”</p>
              <p className="text-xs text-blue-100">Metro Dumaguete College</p>
            </div>
          </div>

          {/* 4 Gradient KPI Cards matching Reference 3 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StudentKpi
              gradient="from-[#0d6efd] to-[#0a58ca]"
              icon={<BookOpen className="w-7 h-7" />}
              value={data?.kpis.gpa ? data.kpis.gpa.toFixed(2) : '—'}
              label="GPA"
            />
            <StudentKpi
              gradient="from-[#19a85d] to-[#138548]"
              icon={<Star className="w-7 h-7" />}
              value={data?.kpis.gwa ? data.kpis.gwa.toFixed(2) : '—'}
              label="GWA"
            />
            <StudentKpi
              gradient="from-[#7c3aed] to-[#5b21b6]"
              icon={<Award className="w-7 h-7" />}
              value={String(data?.kpis.unitsEnrolled ?? 0)}
              label="Units Enrolled"
            />
            <StudentKpi
              gradient="from-[#f59e0b] to-[#d97706]"
              icon={<Calendar className="w-7 h-7" />}
              value={data?.kpis.semesterLabel || '1st Semester'}
              label={data?.kpis.academicYearLabel || 'AY 2025–2026'}
            />
          </div>

          {/* Row 2: My Current Grades + Academic Performance */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-[#062558]">My Current Grades</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('grades')}
                  className="text-xs font-semibold text-[#0e6df3] hover:underline cursor-pointer"
                >
                  View All →
                </button>
              </div>
              <GradesTable grades={allGrades} />
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-[#062558] mb-3">Academic Performance</h3>
              <svg viewBox="0 0 300 140" className="w-full h-36">
                {[30, 60, 90, 115].map((y) => (
                  <line key={y} x1="25" y1={y} x2="285" y2={y} stroke="#e2e8f0" strokeWidth="1" />
                ))}
                <polyline fill="none" stroke="#a78bfa" strokeWidth="2.5" points="50,76 150,64 250,52" />
                <polyline fill="none" stroke="#0e6df3" strokeWidth="3" points="50,56 150,44 250,34" />
                {[
                  { x: 50, y: 56, val: '88.5%', lbl: '1st Sem' },
                  { x: 150, y: 44, val: '90.1%', lbl: '2nd Sem' },
                  { x: 250, y: 34, val: '91.2%', lbl: 'Current' },
                ].map((pt) => (
                  <g key={pt.lbl}>
                    <circle cx={pt.x} cy={pt.y} r="4" fill="#0e6df3" />
                    <text x={pt.x} y={pt.y - 8} textAnchor="middle" className="text-[10px] fill-[#062558] font-bold">
                      {pt.val}
                    </text>
                    <text x={pt.x} y={132} textAnchor="middle" className="text-[10px] fill-slate-500">
                      {pt.lbl}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </div>

          {/* Row 3: GPA Overview, Enrolled Subjects, Announcements */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-[#062558]">GPA / GWA Summary</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('gpa')}
                  className="text-xs font-semibold text-[#0e6df3] hover:underline cursor-pointer"
                >
                  Details →
                </button>
              </div>
              <div className="flex items-center gap-5">
                <div className="relative w-28 h-28 shrink-0">
                  <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                    <circle cx="50" cy="50" r="38" fill="none" stroke="#e2e8f0" strokeWidth="14" />
                    <circle cx="50" cy="50" r="38" fill="none" stroke="#0e6df3" strokeWidth="14" strokeDasharray="120 239" />
                    <circle cx="50" cy="50" r="38" fill="none" stroke="#16a34a" strokeWidth="14" strokeDasharray="90 239" strokeDashoffset="-120" />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-base font-extrabold text-[#062558] tabular-nums">
                      {data?.kpis.gwa ? data.kpis.gwa.toFixed(2) : '—'}
                    </span>
                    <span className="text-[10px] text-slate-500">GWA</span>
                  </div>
                </div>
                <div className="text-xs space-y-1.5 text-slate-600">
                  <p>
                    <span className="font-semibold text-slate-900">Student ID:</span>{' '}
                    <span className="font-mono-num">{data?.profile?.student_id}</span>
                  </p>
                  <p>
                    <span className="font-semibold text-slate-900">Program:</span> {data?.profile?.course_code}
                  </p>
                  <p>
                    <span className="font-semibold text-slate-900">Standing:</span> {data?.profile?.admission_status || 'Regular'}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-[#062558]">Enrolled Subjects</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('enrollment')}
                  className="text-xs font-semibold text-[#0e6df3] hover:underline cursor-pointer"
                >
                  Study Load →
                </button>
              </div>
              <div className="space-y-2 text-xs">
                {allGrades.map((g) => (
                  <div key={g.id} className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100 last:border-none">
                    <div className="truncate">
                      <span className="font-mono-num font-bold text-[#062558]">{g.subject_code}</span>{' '}
                      <span className="text-slate-700">{g.subject_title}</span>
                    </div>
                    <span className="font-mono-num font-semibold text-[#0e6df3] shrink-0">{g.units} units</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-[#062558]">Announcements</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('announcements')}
                  className="text-xs font-semibold text-[#0e6df3] hover:underline cursor-pointer"
                >
                  View All →
                </button>
              </div>
              <div className="space-y-3">
                {(data?.announcements || []).slice(0, 3).map((a) => (
                  <div key={a.id} className="pb-2 border-b border-slate-100 last:border-none">
                    <p className="text-xs font-bold text-slate-900">{a.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{a.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 1. MY ENROLLMENT */}
      {activeTab === 'enrollment' && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-[#062558]">Certificate of Enrollment & Study Load</h2>
                <p className="text-xs text-slate-500">
                  Official enrolled subjects for {data?.kpis.academicYearLabel} · {data?.kpis.semesterLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0e6df3] hover:bg-[#0a58ca] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print Study Load</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-b border-slate-100 text-xs">
              <div>
                <span className="text-slate-500">Student ID</span>
                <p className="font-mono-num font-bold text-[#062558] mt-0.5">{data?.profile?.student_id || '—'}</p>
              </div>
              <div>
                <span className="text-slate-500">Program & Year</span>
                <p className="font-bold text-slate-900 mt-0.5">
                  {data?.profile?.course_code} · {data?.profile?.year_level}
                </p>
              </div>
              <div>
                <span className="text-slate-500">Assigned Section</span>
                <p className="font-bold text-slate-900 mt-0.5">{data?.profile?.section_name || 'Assigned'}</p>
              </div>
              <div>
                <span className="text-slate-500">Total Units Enrolled</span>
                <p className="font-mono-num font-bold text-[#0e6df3] mt-0.5">{data?.kpis.unitsEnrolled ?? 0} units</p>
              </div>
            </div>

            <div className="overflow-x-auto mt-4">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-[#062558] text-white">
                    <th className="py-2.5 px-3">Subject Code</th>
                    <th className="py-2.5 px-3">Subject Description</th>
                    <th className="py-2.5 px-3 text-right">Units</th>
                    <th className="py-2.5 px-3">Term</th>
                    <th className="py-2.5 px-3">Enrollment Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allGrades.map((g) => (
                    <tr key={g.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono-num font-bold text-[#062558]">{g.subject_code}</td>
                      <td className="py-2.5 px-3 text-slate-800">{g.subject_title}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num font-semibold">{g.units}</td>
                      <td className="py-2.5 px-3 text-slate-600">{g.semester_name}</td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Enrolled</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. MY GRADES */}
      {activeTab === 'grades' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-bold text-[#062558]">My Grades</h2>
              <p className="text-xs text-slate-500">
                Prelim (30%), Midterm (30%), and Final (40%) breakdown for {data?.kpis.academicYearLabel}
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100">
              {(['all', 'graded', 'pending'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setGradeFilter(f)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold capitalize cursor-pointer ${
                    gradeFilter === f ? 'bg-white text-[#062558] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
          <GradesTable grades={filteredGrades} showDetails />
        </div>
      )}

      {/* 3. GPA / GWA */}
      {activeTab === 'gpa' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="pb-3 border-b border-slate-100">
              <h2 className="text-lg font-bold text-[#062558]">GPA &amp; GWA Computation Breakdown</h2>
              <p className="text-xs text-slate-500">
                Weighted computation across {gradedSubjects.length} graded subject(s) out of {allGrades.length} enrolled.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl bg-blue-50 border border-blue-200 p-4">
                <p className="text-xs font-semibold text-blue-800">Computed GWA (1.00–5.00)</p>
                <p className="text-2xl font-extrabold text-[#062558] font-mono-num mt-1">
                  {data?.kpis.gwa ? data.kpis.gwa.toFixed(2) : 'Pending'}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4">
                <p className="text-xs font-semibold text-emerald-800">4.0-Scale GPA</p>
                <p className="text-2xl font-extrabold text-emerald-800 font-mono-num mt-1">
                  {data?.kpis.gpa ? data.kpis.gpa.toFixed(2) : 'Pending'}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                <p className="text-xs font-semibold text-slate-600">Honor Eligibility</p>
                <p className="text-sm font-bold text-[#062558] mt-2">
                  {data?.kpis.gwa && data.kpis.gwa <= 1.75
                    ? data.kpis.gwa <= 1.5
                      ? 'With High Honors (Dean’s List)'
                      : 'With Honors (Dean’s List)'
                    : gradedSubjects.length === 0
                      ? 'Awaiting Final Grades'
                      : 'Regular Standing'}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <th className="py-2 px-3">Subject</th>
                    <th className="py-2 px-3 text-right">Units</th>
                    <th className="py-2 px-3 text-right">Final %</th>
                    <th className="py-2 px-3 text-right">MDC Point</th>
                    <th className="py-2 px-3 text-right">Weighted (Units × Point)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {gradedSubjects.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-500">
                        No finalized subject grades encoded yet. Once faculty encodes your grades, your weighted GWA breakdown appears here.
                      </td>
                    </tr>
                  ) : (
                    gradedSubjects.map((g) => (
                      <tr key={g.id}>
                        <td className="py-2.5 px-3 font-semibold text-[#062558]">
                          {g.subject_code} – {g.subject_title}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num">{g.units}</td>
                        <td className="py-2.5 px-3 text-right font-mono-num">{g.final_grade?.toFixed(2)}</td>
                        <td className="py-2.5 px-3 text-right font-mono-num font-bold">{g.equivalent_point?.toFixed(2)}</td>
                        <td className="py-2.5 px-3 text-right font-mono-num">
                          {((g.equivalent_point || 0) * g.units).toFixed(2)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-[#062558] mb-3">MDC Grading Equivalency Table</h3>
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <th className="py-2 px-2 text-left">Percentage</th>
                  <th className="py-2 px-2 text-right">Point</th>
                  <th className="py-2 px-2 text-right">Standing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {PH_GRADING_SCALE.map((row) => (
                  <tr key={row.point}>
                    <td className="py-1.5 px-2 font-mono-num text-slate-700">{row.range}</td>
                    <td className="py-1.5 px-2 text-right font-mono-num font-bold text-[#062558]">{row.point}</td>
                    <td className="py-1.5 px-2 text-right text-slate-600">{row.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. ACADEMIC HISTORY */}
      {activeTab === 'history' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-lg font-bold text-[#062558]">Academic History</h2>
            <p className="text-xs text-slate-500">
              Chronological record of semesters attended and verified subject completions.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 bg-slate-50 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div>
              <p className="font-bold text-[#062558] text-sm">
                {data?.kpis.academicYearLabel} · {data?.kpis.semesterLabel}
              </p>
              <p className="text-slate-600 mt-0.5">
                Program: {data?.profile?.course_code} ({data?.profile?.year_level}) · Section {data?.profile?.section_name}
              </p>
            </div>
            <div className="flex items-center gap-6">
              <div>
                <span className="text-slate-500">Units Enrolled</span>
                <p className="font-mono-num font-bold text-slate-900">{data?.kpis.unitsEnrolled ?? 0}</p>
              </div>
              <div>
                <span className="text-slate-500">Completed / Graded</span>
                <p className="font-mono-num font-bold text-emerald-700">
                  {gradedSubjects.length} / {allGrades.length}
                </p>
              </div>
              <div>
                <span className="text-slate-500">Term GWA</span>
                <p className="font-mono-num font-bold text-[#0e6df3]">
                  {data?.kpis.gwa ? data.kpis.gwa.toFixed(2) : 'In Progress'}
                </p>
              </div>
            </div>
          </div>

          <GradesTable grades={allGrades} showDetails />
        </div>
      )}

      {activeTab === 'announcements' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-base font-bold text-[#062558]">College Announcements</h3>
          <div className="divide-y divide-slate-100">
            {(data?.announcements || []).map((a) => (
              <div key={a.id} className="py-3">
                <p className="text-sm font-bold text-slate-900">{a.title}</p>
                <p className="text-xs text-slate-600 mt-1">{a.body}</p>
                <p className="text-[11px] text-slate-400 mt-1 font-mono-num">{a.published_at}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'profile-security' && <AccountSecurityView />}
    </PortalLayout>
  );
}

function GradesTable({ grades, showDetails = false }: { grades: StudentGradeRow[]; showDetails?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs text-left">
        <thead>
          <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
            <th className="py-2.5 px-3 font-semibold">Subject Code</th>
            <th className="py-2.5 px-3 font-semibold">Subject Description</th>
            {showDetails && <th className="py-2.5 px-3 font-semibold text-right">Units</th>}
            <th className="py-2.5 px-3 font-semibold text-right">Prelim</th>
            <th className="py-2.5 px-3 font-semibold text-right">Midterm</th>
            <th className="py-2.5 px-3 font-semibold text-right">Final</th>
            <th className="py-2.5 px-3 font-semibold text-right">Final Grade</th>
            {showDetails && <th className="py-2.5 px-3 font-semibold text-right">Point</th>}
            <th className="py-2.5 px-3 font-semibold">Remarks</th>
            {showDetails && <th className="py-2.5 px-3 font-semibold">Status</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {grades.length === 0 ? (
            <tr>
              <td colSpan={showDetails ? 10 : 7} className="py-8 text-center text-slate-500">
                No matching grade records found.
              </td>
            </tr>
          ) : (
            grades.map((g) => (
              <tr key={g.id} className="hover:bg-slate-50">
                <td className="py-2.5 px-3 font-mono-num font-bold text-[#062558]">{g.subject_code}</td>
                <td className="py-2.5 px-3 text-slate-800">{g.subject_title}</td>
                {showDetails && <td className="py-2.5 px-3 text-right font-mono-num">{g.units}</td>}
                <td className="py-2.5 px-3 text-right font-mono-num">{g.prelim ?? '—'}</td>
                <td className="py-2.5 px-3 text-right font-mono-num">{g.midterm ?? '—'}</td>
                <td className="py-2.5 px-3 text-right font-mono-num">{g.final ?? '—'}</td>
                <td className="py-2.5 px-3 text-right font-mono-num font-bold text-[#062558]">
                  {g.final_grade !== null ? g.final_grade.toFixed(2) : 'Pending'}
                </td>
                {showDetails && (
                  <td className="py-2.5 px-3 text-right font-mono-num">
                    {g.equivalent_point !== null ? g.equivalent_point.toFixed(2) : '—'}
                  </td>
                )}
                <td className={`py-2.5 px-3 font-semibold ${g.remarks === 'Failed' ? 'text-red-600' : 'text-emerald-700'}`}>
                  {g.remarks}
                </td>
                {showDetails && <td className="py-2.5 px-3 capitalize text-slate-600">{g.status}</td>}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function StudentKpi({
  gradient,
  icon,
  value,
  label,
}: {
  gradient: string;
  icon: React.ReactNode;
  value: string;
  label: string;
}) {
  return (
    <div className={`rounded-xl bg-gradient-to-br ${gradient} text-white p-5 shadow-sm flex items-center gap-4`}>
      <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">{icon}</div>
      <div>
        <p className="text-xl sm:text-2xl font-extrabold tabular-nums leading-none">{value}</p>
        <p className="text-xs font-semibold text-white/95 mt-1">{label}</p>
      </div>
    </div>
  );
}
