import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  GraduationCap,
  History,
  LayoutDashboard,
  Lock,
  Save,
  Send,
  Users,
} from 'lucide-react';
import { PortalLayout, type SidebarNavItem } from '../../components/PortalLayout';
import { AccountSecurityView } from '../../components/AccountSecurityView';
import { ApiError, apiFetch } from '../../services/api';

interface FacultyClass {
  id: number;
  subject_code: string;
  subject_title: string;
  units: number;
  section_code: string;
  course_code: string;
  academic_year: string;
  semester_name: string;
  schedule: string;
  room: string;
  student_count: number;
}

interface ClassStudent {
  grade_id: number;
  student_user_id: number;
  student_id: string;
  first_name: string;
  last_name: string;
  prelim: number | null;
  midterm: number | null;
  final: number | null;
  final_grade: number | null;
  equivalent_point: number | null;
  remarks: string;
  status: string;
}

interface FacultyDashboardData {
  profile: { employee_id: string; department: string; position_title: string } | null;
  kpis: {
    mySubjects: number;
    totalStudents: number;
    gradesEncoded: number;
    pendingSubmissions: number;
  };
  classes: FacultyClass[];
  submissions: Array<{
    id: number;
    subject_code: string;
    section_code: string;
    total_students: number;
    status: string;
    submitted_at: string;
  }>;
  announcements: Array<{ id: number; title: string; body: string; published_at: string }>;
}

export function FacultyDashboard() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [data, setData] = useState<FacultyDashboardData | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const [students, setStudents] = useState<ClassStudent[]>([]);
  const [edits, setEdits] = useState<Record<number, { prelim: string; midterm: string; final: string }>>({});
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await apiFetch<FacultyDashboardData>('/api/faculty/dashboard');
      setData(res);
      if (res.classes.length > 0 && !selectedClassId) {
        setSelectedClassId(res.classes[0].id);
      }
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Unable to load faculty data.' });
    }
  }, [selectedClassId]);

  const loadClassStudents = useCallback(async (assignmentId: number) => {
    try {
      const res = await apiFetch<{ students: ClassStudent[] }>(`/api/faculty/classes/${assignmentId}/students`);
      setStudents(res.students);
      const initEdits: Record<number, { prelim: string; midterm: string; final: string }> = {};
      res.students.forEach((s) => {
        initEdits[s.grade_id] = {
          prelim: s.prelim !== null ? String(s.prelim) : '',
          midterm: s.midterm !== null ? String(s.midterm) : '',
          final: s.final !== null ? String(s.final) : '',
        };
      });
      setEdits(initEdits);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Unable to load class roster.' });
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (selectedClassId) {
      void loadClassStudents(selectedClassId);
    }
  }, [selectedClassId, loadClassStudents]);

  async function saveGrade(gradeId: number) {
    setFeedback(null);
    const row = edits[gradeId];
    if (!row) return;
    const prelim = Number(row.prelim);
    const midterm = Number(row.midterm);
    const final = Number(row.final);
    if (Number.isNaN(prelim) || Number.isNaN(midterm) || Number.isNaN(final)) {
      setFeedback({ type: 'err', text: 'Enter numeric Prelim, Midterm, and Final grades (50–100).' });
      return;
    }

    try {
      await apiFetch(`/api/faculty/grades/${gradeId}`, {
        method: 'PUT',
        body: JSON.stringify({ prelim, midterm, final }),
      });
      setFeedback({ type: 'ok', text: 'Student grade encoded and computed.' });
      if (selectedClassId) await loadClassStudents(selectedClassId);
      await loadDashboard();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Failed to save grade.' });
    }
  }

  async function submitClassGrades() {
    if (!selectedClassId) return;
    setFeedback(null);
    try {
      const res = await apiFetch<{ message: string }>(`/api/faculty/classes/${selectedClassId}/submit`, {
        method: 'POST',
      });
      setFeedback({ type: 'ok', text: res.message });
      await loadClassStudents(selectedClassId);
      await loadDashboard();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Failed to submit grades.' });
    }
  }

  const navItems: SidebarNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'subjects', label: 'My Subjects & Classes', icon: BookOpen },
    { id: 'grade-encoding', label: 'Grade Encoding', icon: FileSpreadsheet },
    { id: 'submissions', label: 'Grade Submission', icon: Send },
    { id: 'history', label: 'Submission History', icon: History },
    { id: 'profile-security', label: 'My Profile & Security', icon: Lock, dividerBefore: true },
  ];

  return (
    <PortalLayout
      portalSubtitle="College Grading Management System"
      roleLabel="Faculty"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      showAcademicYearCard
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-[#062558] flex items-center gap-2">
          <GraduationCap className="w-6 h-6 text-[#0e6df3]" />
          <span>Faculty Dashboard</span>
        </h2>
        {data?.profile && (
          <span className="text-xs text-slate-600 font-medium">
            {data.profile.department} · ID <span className="font-mono-num font-bold">{data.profile.employee_id}</span>
          </span>
        )}
      </div>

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
          {/* 4 Gradient KPI Cards matching Reference 2 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <FacultyKpi
              gradient="from-[#0d6efd] to-[#0a58ca]"
              icon={<BookOpen className="w-7 h-7" />}
              value={String(data?.kpis.mySubjects ?? 0)}
              label="My Subjects"
            />
            <FacultyKpi
              gradient="from-[#19a85d] to-[#138548]"
              icon={<Users className="w-7 h-7" />}
              value={String(data?.kpis.totalStudents ?? 0)}
              label="Total Students"
            />
            <FacultyKpi
              gradient="from-[#7c3aed] to-[#5b21b6]"
              icon={<CheckCircle2 className="w-7 h-7" />}
              value={String(data?.kpis.gradesEncoded ?? 0)}
              label="Grades Encoded"
            />
            <FacultyKpi
              gradient="from-[#f59e0b] to-[#d97706]"
              icon={<Send className="w-7 h-7" />}
              value={String(data?.kpis.pendingSubmissions ?? 0)}
              label="Pending Submission"
            />
          </div>

          {/* Row 2: Class Performance Overview, Subject Load, Recent Announcements */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-[#062558] mb-3">Class Performance Overview</h3>
              <svg viewBox="0 0 320 135" className="w-full h-36">
                {[25, 55, 85, 110].map((y) => (
                  <line key={y} x1="25" y1={y} x2="305" y2={y} stroke="#e2e8f0" strokeWidth="1" />
                ))}
                <polyline fill="none" stroke="#a78bfa" strokeWidth="2.5" points="45,86 125,74 205,64 285,56" />
                <polyline fill="none" stroke="#0e6df3" strokeWidth="3" points="45,68 125,56 205,46 285,38" />
                {[
                  { x: 45, y: 68, v: '72%', w: 'Week 1' },
                  { x: 125, y: 56, v: '76%', w: 'Week 4' },
                  { x: 205, y: 46, v: '80%', w: 'Week 8' },
                  { x: 285, y: 38, v: '83%', w: 'Week 12' },
                ].map((p) => (
                  <g key={p.w}>
                    <circle cx={p.x} cy={p.y} r="4" fill="#0e6df3" />
                    <text x={p.x} y={p.y - 8} textAnchor="middle" className="text-[10px] fill-[#062558] font-bold">
                      {p.v}
                    </text>
                    <text x={p.x} y={128} textAnchor="middle" className="text-[10px] fill-slate-500">
                      {p.w}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-[#062558] mb-3">Assigned Subject Load</h3>
              <div className="space-y-2.5">
                {(data?.classes || []).length === 0 ? (
                  <p className="text-xs text-slate-500">No subjects assigned yet.</p>
                ) : (
                  (data?.classes || []).map((c) => (
                    <div key={c.id} className="flex items-center justify-between text-xs pb-2 border-b border-slate-100">
                      <div>
                        <p className="font-bold text-[#062558]">{c.subject_code} · {c.section_code}</p>
                        <p className="text-[11px] text-slate-500">{c.subject_title}</p>
                      </div>
                      <span className="font-mono-num font-semibold text-[#0e6df3]">{c.student_count} students</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-[#062558] mb-3">Faculty Advisories</h3>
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

          {/* Row 3: Interactive Grade Encoding Panel matching Reference 2 */}
          <GradeEncodingCard
            classes={data?.classes || []}
            selectedClassId={selectedClassId}
            onSelectClass={setSelectedClassId}
            students={students}
            edits={edits}
            onEditChange={(gradeId, field, value) =>
              setEdits((prev) => ({
                ...prev,
                [gradeId]: { ...(prev[gradeId] || { prelim: '', midterm: '', final: '' }), [field]: value },
              }))
            }
            onSaveGrade={(id) => void saveGrade(id)}
            onSubmitClass={() => void submitClassGrades()}
          />
        </div>
      )}

      {activeTab === 'subjects' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="text-base font-bold text-[#062558] mb-3">My Assigned Classes</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(data?.classes || []).map((c) => (
              <div key={c.id} className="rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#062558]">{c.subject_code} – {c.subject_title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Section: {c.section_code} · {c.schedule} · {c.room}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedClassId(c.id);
                    setActiveTab('grade-encoding');
                  }}
                  className="rounded-lg bg-[#0e6df3] hover:bg-[#0a58ca] text-white text-xs font-semibold px-3 py-1.5 cursor-pointer whitespace-nowrap"
                >
                  Encode Grades
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'grade-encoding' && (
        <GradeEncodingCard
          classes={data?.classes || []}
          selectedClassId={selectedClassId}
          onSelectClass={setSelectedClassId}
          students={students}
          edits={edits}
          onEditChange={(gradeId, field, value) =>
            setEdits((prev) => ({
              ...prev,
              [gradeId]: { ...(prev[gradeId] || { prelim: '', midterm: '', final: '' }), [field]: value },
            }))
          }
          onSaveGrade={(id) => void saveGrade(id)}
          onSubmitClass={() => void submitClassGrades()}
        />
      )}

      {activeTab === 'submissions' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-[#062558]">Submit Grade Sheets to Registrar</h3>
              <p className="text-xs text-slate-500">
                Select an assigned class below to submit encoded Prelim, Midterm, and Final grades for verification.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(data?.classes || []).map((c) => {
              const submitted = (data?.submissions || []).find((s) => s.subject_code === c.subject_code && s.section_code === c.section_code);
              return (
                <div key={c.id} className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[#062558]">{c.subject_code} – {c.subject_title}</p>
                      <p className="text-xs text-slate-500">{c.section_code} · {c.student_count} enrolled students</p>
                    </div>
                    <span className="text-xs font-semibold capitalize text-[#0e6df3]">
                      {submitted ? submitted.status : 'Ready to Submit'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedClassId(c.id);
                        setActiveTab('grade-encoding');
                      }}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Review Grades
                    </button>
                    <button
                      type="button"
                      disabled={c.student_count === 0}
                      onClick={async () => {
                        setSelectedClassId(c.id);
                        try {
                          const res = await apiFetch<{ message: string }>(`/api/faculty/classes/${c.id}/submit`, { method: 'POST' });
                          setFeedback({ type: 'ok', text: res.message });
                          await loadDashboard();
                        } catch (err) {
                          setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Submission failed.' });
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0e6df3] hover:bg-[#0a58ca] disabled:opacity-40 text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Submit Grade Sheet</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="text-base font-bold text-[#062558] mb-3 flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-[#0e6df3]" />
            <span>Grade Submission History</span>
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-[#062558] text-white">
                  <th className="py-2.5 px-3">Subject</th>
                  <th className="py-2.5 px-3">Section</th>
                  <th className="py-2.5 px-3">Total Students</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Submitted At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.submissions || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No grade sheets submitted yet.
                    </td>
                  </tr>
                ) : (
                  (data?.submissions || []).map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{s.subject_code}</td>
                      <td className="py-2.5 px-3">{s.section_code}</td>
                      <td className="py-2.5 px-3 font-mono-num">{s.total_students}</td>
                      <td className="py-2.5 px-3 capitalize font-semibold text-[#0e6df3]">{s.status}</td>
                      <td className="py-2.5 px-3 font-mono-num text-slate-500">{s.submitted_at}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'profile-security' && <AccountSecurityView />}
    </PortalLayout>
  );
}

function GradeEncodingCard({
  classes,
  selectedClassId,
  onSelectClass,
  students,
  edits,
  onEditChange,
  onSaveGrade,
  onSubmitClass,
}: {
  classes: FacultyClass[];
  selectedClassId: number | null;
  onSelectClass: (id: number) => void;
  students: ClassStudent[];
  edits: Record<number, { prelim: string; midterm: string; final: string }>;
  onEditChange: (gradeId: number, field: 'prelim' | 'midterm' | 'final', val: string) => void;
  onSaveGrade: (gradeId: number) => void;
  onSubmitClass: () => void;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-[#062558] flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-[#0e6df3]" />
          <span>Grade Encoding</span>
        </h3>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedClassId ?? ''}
            onChange={(e) => onSelectClass(Number(e.target.value))}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white font-medium"
          >
            {classes.length === 0 ? (
              <option value="">No assigned classes</option>
            ) : (
              classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.subject_code} – {c.subject_title} ({c.section_code})
                </option>
              ))
            )}
          </select>
          <button
            type="button"
            disabled={!selectedClassId || students.length === 0}
            onClick={onSubmitClass}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0e6df3] hover:bg-[#0a58ca] disabled:opacity-50 text-white px-3.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Submit Class Grades</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead>
            <tr className="bg-[#062558] text-white">
              <th className="py-2.5 px-3">Student ID</th>
              <th className="py-2.5 px-3">Student Name</th>
              <th className="py-2.5 px-3">Prelim (30%)</th>
              <th className="py-2.5 px-3">Midterm (30%)</th>
              <th className="py-2.5 px-3">Final (40%)</th>
              <th className="py-2.5 px-3">Final Grade</th>
              <th className="py-2.5 px-3">Remarks</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {students.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-slate-500">
                  No enrolled students in this class assignment yet.
                </td>
              </tr>
            ) : (
              students.map((st) => {
                const ed = edits[st.grade_id] || { prelim: '', midterm: '', final: '' };
                const locked = st.status === 'approved' || st.status === 'locked';
                return (
                  <tr key={st.grade_id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono-num font-semibold text-slate-800">{st.student_id}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {st.last_name}, {st.first_name}
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        min={50}
                        max={100}
                        disabled={locked}
                        value={ed.prelim}
                        onChange={(e) => onEditChange(st.grade_id, 'prelim', e.target.value)}
                        className="w-16 rounded border border-slate-300 px-2 py-1 text-xs font-mono-num"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        min={50}
                        max={100}
                        disabled={locked}
                        value={ed.midterm}
                        onChange={(e) => onEditChange(st.grade_id, 'midterm', e.target.value)}
                        className="w-16 rounded border border-slate-300 px-2 py-1 text-xs font-mono-num"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        min={50}
                        max={100}
                        disabled={locked}
                        value={ed.final}
                        onChange={(e) => onEditChange(st.grade_id, 'final', e.target.value)}
                        className="w-16 rounded border border-slate-300 px-2 py-1 text-xs font-mono-num"
                      />
                    </td>
                    <td className="py-2.5 px-3 font-mono-num font-bold text-[#062558]">
                      {st.final_grade !== null ? st.final_grade.toFixed(2) : '—'}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-emerald-700">{st.remarks}</td>
                    <td className="py-2.5 px-3 capitalize text-slate-600">{st.status}</td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => onSaveGrade(st.grade_id)}
                        className="inline-flex items-center gap-1 rounded bg-[#0e6df3] hover:bg-[#0a58ca] disabled:opacity-40 text-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                      >
                        <Save className="w-3 h-3" />
                        <span>Save</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FacultyKpi({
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
