import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  History,
  LayoutDashboard,
  Lock,
  Printer,
  RotateCcw,
  Users,
} from 'lucide-react';
import { PortalLayout, type SidebarNavItem } from '../../components/PortalLayout';
import { AccountSecurityView } from '../../components/AccountSecurityView';
import { ApiError, apiFetch } from '../../services/api';

interface RegistrarDashboardData {
  profile: { employee_id: string; office_unit: string } | null;
  kpis: {
    totalStudents: number;
    totalEnrollments: number;
    pendingVerifications: number;
    approvedGrades: number;
    incompleteGrades: number;
  };
  pendingSubmissions: Array<{
    id: number;
    subject_code: string;
    subject_title: string;
    section_code: string;
    faculty_name: string;
    total_students: number;
    status: string;
    submitted_at: string;
  }>;
  programApprovalMonitoring: Array<{
    program: string;
    totalClasses: number;
    pendingApproval: number;
    approved: number;
  }>;
  studentRecords: Array<{
    id: number;
    institutional_id: string;
    first_name: string;
    last_name: string;
    email: string;
    status: string;
    course_code: string;
    year_level: string;
    section_name: string;
  }>;
}

export function RegistrarDashboard() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [data, setData] = useState<RegistrarDashboardData | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    try {
      const res = await apiFetch<RegistrarDashboardData>('/api/registrar/dashboard');
      setData(res);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Unable to load registrar data.' });
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleVerifySubmission(submissionId: number, decision: 'verified' | 'correction_requested') {
    setFeedback(null);
    try {
      const res = await apiFetch<{ message: string }>(`/api/registrar/submissions/${submissionId}/verify`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          notes: decision === 'verified' ? 'Verified by Registrar Office' : 'Please review incomplete or conditional entries',
        }),
      });
      setFeedback({ type: 'ok', text: res.message });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Verification failed.' });
    }
  }

  const navItems: SidebarNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'student-records', label: 'Student Records', icon: Users },
    { id: 'verification', label: 'Grade Verification', icon: ClipboardCheck, badge: data?.kpis.pendingVerifications },
    { id: 'monitoring', label: 'Approval Monitoring', icon: BarChart3 },
    { id: 'transcripts', label: 'Transcript of Records', icon: FileText },
    { id: 'reports', label: 'Reports', icon: FileSpreadsheet },
    { id: 'profile-security', label: 'My Profile & Security', icon: Lock, dividerBefore: true },
  ];

  const totalChecked = (data?.kpis.approvedGrades || 0) + (data?.kpis.incompleteGrades || 0);
  const verifiedPct = totalChecked > 0 ? Math.round(((data?.kpis.approvedGrades || 0) / totalChecked) * 100) : 92;

  return (
    <PortalLayout
      portalSubtitle="Registrar Portal"
      roleLabel="Registrar"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      showAcademicYearCard
    >
      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          {/* 4 Gradient KPI Cards matching Reference 4 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <RegKpi
              gradient="from-[#0d6efd] to-[#0a58ca]"
              icon={<Users className="w-7 h-7" />}
              value={String(data?.kpis.totalStudents ?? 0)}
              label="Total Students"
            />
            <RegKpi
              gradient="from-[#19a85d] to-[#138548]"
              icon={<ClipboardCheck className="w-7 h-7" />}
              value={String(data?.kpis.pendingVerifications ?? 0)}
              label="Pending Verification"
            />
            <RegKpi
              gradient="from-[#7c3aed] to-[#5b21b6]"
              icon={<CheckCircle2 className="w-7 h-7" />}
              value={String(data?.kpis.approvedGrades ?? 0)}
              label="Approved Grades"
            />
            <RegKpi
              gradient="from-[#f59e0b] to-[#d97706]"
              icon={<AlertCircle className="w-7 h-7" />}
              value={String(data?.kpis.incompleteGrades ?? 0)}
              label="Incomplete Grades"
            />
          </div>

          {/* Row 2: Verification Donut, Academic Records Overview, Enrollment Trend */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-[#062558] mb-4">Grade Verification Status</h3>
              <div className="flex items-center gap-5">
                <div className="relative w-32 h-32 shrink-0">
                  <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                    <circle cx="50" cy="50" r="38" fill="none" stroke="#f59e0b" strokeWidth="14" />
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      fill="none"
                      stroke="#0e6df3"
                      strokeWidth="14"
                      strokeDasharray={`${Math.round((verifiedPct / 100) * 239)} 239`}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-lg font-extrabold text-[#062558] tabular-nums">{verifiedPct}%</span>
                    <span className="text-[10px] text-slate-500">Verified</span>
                  </div>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#0e6df3]" />
                    <span>Verified ({verifiedPct}%)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                    <span>Pending ({100 - verifiedPct}%)</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-[#062558] mb-3">Academic Records Overview</h3>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <GraduationCap className="w-4 h-4 text-[#0e6df3] mb-1" />
                  <p className="text-lg font-extrabold text-[#062558] tabular-nums">{data?.kpis.totalStudents ?? 0}</p>
                  <p className="text-[11px] text-slate-500">Student Profiles</p>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <BookOpen className="w-4 h-4 text-emerald-600 mb-1" />
                  <p className="text-lg font-extrabold text-[#062558] tabular-nums">{data?.kpis.totalEnrollments ?? 0}</p>
                  <p className="text-[11px] text-slate-500">Enrolled Subjects</p>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <CheckCircle2 className="w-4 h-4 text-violet-600 mb-1" />
                  <p className="text-lg font-extrabold text-[#062558] tabular-nums">{data?.kpis.approvedGrades ?? 0}</p>
                  <p className="text-[11px] text-slate-500">Verified Grades</p>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <History className="w-4 h-4 text-amber-600 mb-1" />
                  <p className="text-lg font-extrabold text-[#062558] tabular-nums">{data?.kpis.pendingVerifications ?? 0}</p>
                  <p className="text-[11px] text-slate-500">Pending Sheets</p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-[#062558] mb-3">Enrollment Trend</h3>
              <div className="h-36 flex items-end justify-around gap-4 pt-4 border-b border-slate-200">
                {[
                  { label: '1st Sem 24–25', h: 72 },
                  { label: '2nd Sem 24–25', h: 84 },
                  { label: '1st Sem 25–26', h: 94 },
                ].map((b) => (
                  <div key={b.label} className="flex flex-col items-center gap-1 flex-1 h-full justify-end">
                    <div className="w-8 rounded-t bg-[#0e6df3]" style={{ height: `${b.h}%` }} />
                    <span className="text-[10px] text-slate-600 text-center">{b.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Row 3: Pending Grade Verification Table */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-[#062558]">Pending Grade Verification</h3>
              <button
                type="button"
                onClick={() => setActiveTab('verification')}
                className="text-xs font-semibold text-[#0e6df3] hover:underline cursor-pointer"
              >
                View All →
              </button>
            </div>
            <SubmissionsTable submissions={data?.pendingSubmissions || []} onVerify={handleVerifySubmission} />
          </div>

          {/* Row 4: Grade Approval Monitoring + Quick Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-[#062558] mb-3">Grade Approval Monitoring</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <th className="py-2 px-3">Program</th>
                      <th className="py-2 px-3 text-right">Assigned Classes</th>
                      <th className="py-2 px-3 text-right">Pending</th>
                      <th className="py-2 px-3 text-right">Verified / Approved</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data?.programApprovalMonitoring || []).map((row) => (
                      <tr key={row.program}>
                        <td className="py-2.5 px-3 font-bold text-[#062558]">{row.program}</td>
                        <td className="py-2.5 px-3 text-right font-mono-num">{row.totalClasses}</td>
                        <td className="py-2.5 px-3 text-right font-mono-num text-amber-600 font-semibold">
                          {row.pendingApproval || 0}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num text-emerald-700 font-semibold">
                          {row.approved || 0}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-[#062558] mb-3">Quick Actions</h3>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveTab('student-records')}
                  className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 p-3 flex flex-col items-center gap-1.5 font-semibold text-[#062558] cursor-pointer"
                >
                  <Users className="w-5 h-5 text-[#0e6df3]" />
                  <span>View Students</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('verification')}
                  className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50 p-3 flex flex-col items-center gap-1.5 font-semibold text-[#062558] cursor-pointer"
                >
                  <ClipboardCheck className="w-5 h-5 text-emerald-600" />
                  <span>Verify Grades</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('transcripts')}
                  className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-violet-50 p-3 flex flex-col items-center gap-1.5 font-semibold text-[#062558] cursor-pointer"
                >
                  <Printer className="w-5 h-5 text-violet-600" />
                  <span>Transcripts</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('reports')}
                  className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-amber-50 p-3 flex flex-col items-center gap-1.5 font-semibold text-[#062558] cursor-pointer"
                >
                  <FileSpreadsheet className="w-5 h-5 text-amber-600" />
                  <span>Reports</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'verification' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-base font-bold text-[#062558]">Faculty Grade Sheet Verification</h3>
          <SubmissionsTable submissions={data?.pendingSubmissions || []} onVerify={handleVerifySubmission} />
        </div>
      )}

      {activeTab === 'monitoring' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h3 className="text-base font-bold text-[#062558]">Program Grade Approval Monitoring</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(data?.programApprovalMonitoring || []).map((row) => {
              const total = row.totalClasses || 0;
              const approved = row.approved || 0;
              const pct = total > 0 ? Math.round((approved / total) * 100) : 0;
              return (
                <div key={row.program} className="rounded-xl border border-slate-200 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#062558]">{row.program}</span>
                    <span className="text-xs font-mono-num font-bold text-[#0e6df3]">{pct}% Approved</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-[#0e6df3]" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>Assigned Classes: {total}</span>
                    <span>Pending: {row.pendingApproval || 0}</span>
                    <span>Approved: {approved}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'student-records' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-base font-bold text-[#062558]">Official Student Academic Records</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-[#062558] text-white">
                  <th className="py-2.5 px-3">Student ID</th>
                  <th className="py-2.5 px-3">Full Name</th>
                  <th className="py-2.5 px-3">Program</th>
                  <th className="py-2.5 px-3">Year Level</th>
                  <th className="py-2.5 px-3">Section</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.studentRecords || []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No approved student records yet.
                    </td>
                  </tr>
                ) : (
                  (data?.studentRecords || []).map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono-num font-semibold text-[#062558]">{st.institutional_id}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">
                        {st.last_name}, {st.first_name}
                      </td>
                      <td className="py-2.5 px-3 font-semibold">{st.course_code}</td>
                      <td className="py-2.5 px-3">{st.year_level}</td>
                      <td className="py-2.5 px-3">{st.section_name}</td>
                      <td className="py-2.5 px-3 capitalize font-semibold text-emerald-700">{st.status}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'transcripts' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-[#062558]">Official Transcript of Records (TOR)</h3>
              <p className="text-xs text-slate-500">Generate printable official student transcripts for verified records.</p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0e6df3] hover:bg-[#0a58ca] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print Transcript Preview</span>
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(data?.studentRecords || []).map((st) => (
              <div key={st.id} className="rounded-xl border border-slate-200 p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-[#062558]">{st.last_name}, {st.first_name}</p>
                  <p className="text-xs text-slate-500 font-mono-num">
                    {st.institutional_id} · {st.course_code} ({st.year_level})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-[#062558] hover:bg-slate-50 cursor-pointer"
                >
                  Generate TOR
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'reports' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h3 className="text-base font-bold text-[#062558]">Registrar Verification &amp; Enrollment Reports</h3>
            <p className="text-xs text-slate-500">Institutional summary metrics for Academic Year 2025–2026.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <p className="text-slate-500">Verified Grade Rate</p>
              <p className="text-2xl font-extrabold text-[#062558] font-mono-num mt-1">{verifiedPct}%</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <p className="text-slate-500">Total Active Enrollments</p>
              <p className="text-2xl font-extrabold text-[#0e6df3] font-mono-num mt-1">{data?.kpis.totalEnrollments ?? 0}</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <p className="text-slate-500">Incomplete / Returned Grades</p>
              <p className="text-2xl font-extrabold text-amber-600 font-mono-num mt-1">{data?.kpis.incompleteGrades ?? 0}</p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'profile-security' && <AccountSecurityView />}
    </PortalLayout>
  );
}

function SubmissionsTable({
  submissions,
  onVerify,
}: {
  submissions: RegistrarDashboardData['pendingSubmissions'];
  onVerify: (id: number, decision: 'verified' | 'correction_requested') => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs text-left">
        <thead>
          <tr className="bg-[#062558] text-white">
            <th className="py-2.5 px-3">Subject</th>
            <th className="py-2.5 px-3">Section</th>
            <th className="py-2.5 px-3">Instructor</th>
            <th className="py-2.5 px-3">Submitted Date</th>
            <th className="py-2.5 px-3">Status</th>
            <th className="py-2.5 px-3 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {submissions.length === 0 ? (
            <tr>
              <td colSpan={6} className="py-8 text-center text-slate-500">
                No faculty grade submissions recorded yet.
              </td>
            </tr>
          ) : (
            submissions.map((sub) => (
              <tr key={sub.id} className="hover:bg-slate-50">
                <td className="py-2.5 px-3 font-semibold text-[#062558]">
                  {sub.subject_code} – {sub.subject_title}
                </td>
                <td className="py-2.5 px-3">{sub.section_code}</td>
                <td className="py-2.5 px-3">{sub.faculty_name}</td>
                <td className="py-2.5 px-3 font-mono-num text-slate-600">{sub.submitted_at}</td>
                <td className="py-2.5 px-3 capitalize font-semibold text-[#0e6df3]">{sub.status}</td>
                <td className="py-2.5 px-3 text-right space-x-2 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onVerify(sub.id, 'verified')}
                    className="inline-flex items-center gap-1 rounded bg-[#0e6df3] hover:bg-[#0a58ca] text-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Verify</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onVerify(sub.id, 'correction_requested')}
                    className="inline-flex items-center gap-1 rounded bg-amber-600 hover:bg-amber-700 text-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Request Correction</span>
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function RegKpi({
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
        <p className="text-2xl font-extrabold tabular-nums leading-none">{value}</p>
        <p className="text-xs font-semibold text-white/95 mt-1">{label}</p>
      </div>
    </div>
  );
}
