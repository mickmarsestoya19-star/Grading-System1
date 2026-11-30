import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  GraduationCap,
  KeyRound,
  Layers,
  LayoutDashboard,
  Lock,
  Megaphone,
  Plus,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { PortalLayout, type SidebarNavItem } from '../../components/PortalLayout';
import { AccountSecurityView } from '../../components/AccountSecurityView';
import { ApiError, apiFetch } from '../../services/api';
import { COURSES_LIST, DEPARTMENTS, YEAR_LEVELS } from '../../shared/validation';

interface AdminDashboardData {
  kpis: {
    totalStudents: number;
    totalFaculty: number;
    totalCourses: number;
    pendingRegistrations: number;
    submissionRate: number;
  };
  programStats: Array<{ program: string; programName: string; enrolledStudents: number }>;
  announcements: Array<{ id: number; title: string; body: string; audience: string; published_at: string }>;
  recentActivities: Array<{
    id: number;
    actor_role: string;
    action: string;
    target_type: string;
    created_at: string;
    first_name: string | null;
    last_name: string | null;
  }>;
}

interface RegistrationRequestRow {
  id: number;
  user_id: number;
  requested_role: 'student' | 'faculty';
  institutional_id: string;
  submitted_payload_json: string;
  status: 'pending' | 'approved' | 'rejected';
  review_notes: string;
  created_at: string;
  username: string;
  email: string;
  first_name: string;
  middle_name: string;
  last_name: string;
  contact_number: string;
  email_verified: number;
}

interface UserRow {
  id: number;
  institutional_id: string;
  username: string;
  email: string;
  role: 'administrator' | 'faculty' | 'registrar' | 'student';
  status: 'pending' | 'approved' | 'rejected' | 'suspended' | 'inactive';
  email_verified: number;
  first_name: string;
  last_name: string;
  contact_number: string;
  created_at: string;
}

interface AuditLogRow {
  id: number;
  actor_role: string;
  action: string;
  target_type: string;
  target_id: string;
  details_json: string;
  ip_address: string;
  created_at: string;
  username: string | null;
  first_name: string | null;
  last_name: string | null;
}

interface AcademicData {
  courses: Array<{ id: number; code: string; name: string; department: string; total_units: number }>;
  subjects: Array<{ id: number; code: string; title: string; units: number; course_code: string; year_level: string }>;
  sections: Array<{ id: number; code: string; course_code: string; year_level: string }>;
  gradeSubmissions: Array<{
    id: number;
    subject_code: string;
    subject_title: string;
    section_code: string;
    faculty_name: string;
    total_students: number;
    status: string;
    submitted_at: string;
  }>;
  announcements: Array<{ id: number; title: string; body: string; audience: string; published_at: string }>;
}

export function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [dash, setDash] = useState<AdminDashboardData | null>(null);
  const [registrations, setRegistrations] = useState<RegistrationRequestRow[]>([]);
  const [usersList, setUsersList] = useState<UserRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [academic, setAcademic] = useState<AcademicData | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [recoveryPreview, setRecoveryPreview] = useState<string>('');
  const [invitePreview, setInvitePreview] = useState<{ token: string; link: string } | null>(null);

  // Create account modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    firstName: '',
    middleName: '',
    lastName: '',
    institutionalId: '',
    email: '',
    officeUnit: 'Office of the College Registrar',
  });
  const [createForm, setCreateForm] = useState({
    role: 'registrar' as 'registrar' | 'administrator' | 'faculty' | 'student',
    firstName: '',
    middleName: '',
    lastName: '',
    institutionalId: '',
    username: '',
    email: '',
    contactNumber: '09171234567',
    password: '',
    department: DEPARTMENTS[0] as string,
    courseCode: 'BSCS' as 'BSCS' | 'BSIT' | 'BSBA' | 'BSTM',
    yearLevel: '1st Year' as '1st Year' | '2nd Year' | '3rd Year' | '4th Year',
    sectionCode: 'BSCS 1A',
  });

  // New announcement form
  const [annForm, setAnnForm] = useState({
    title: '',
    body: '',
    audience: 'all' as 'all' | 'student' | 'faculty' | 'registrar',
  });

  const loadAll = useCallback(async () => {
    try {
      const [d, regs, u, logs, acad] = await Promise.all([
        apiFetch<AdminDashboardData>('/api/admin/dashboard'),
        apiFetch<{ registrations: RegistrationRequestRow[] }>('/api/admin/registrations'),
        apiFetch<{ users: UserRow[] }>('/api/admin/users'),
        apiFetch<{ logs: AuditLogRow[] }>('/api/admin/audit-logs'),
        apiFetch<AcademicData>('/api/admin/academic'),
      ]);
      setDash(d);
      setRegistrations(regs.registrations);
      setUsersList(u.users);
      setAuditLogs(logs.logs);
      setAcademic(acad);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Unable to load admin data.',
      });
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleReviewRegistration(id: number, decision: 'approved' | 'rejected') {
    setFeedback(null);
    try {
      const res = await apiFetch<{ message: string }>(`/api/admin/registrations/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          notes: decision === 'approved' ? 'Verified against MDC records' : 'Registration details could not be verified',
        }),
      });
      setFeedback({ type: 'ok', text: res.message });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Action failed.' });
    }
  }

  async function handleUpdateUserStatus(id: number, status: 'approved' | 'suspended' | 'inactive' | 'rejected') {
    setFeedback(null);
    try {
      const res = await apiFetch<{ message: string }>(`/api/admin/users/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setFeedback({ type: 'ok', text: res.message });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Failed to update status.' });
    }
  }

  async function handleIssueRecoveryLink(id: number) {
    setFeedback(null);
    setRecoveryPreview('');
    try {
      const res = await apiFetch<{ recoveryPath: string }>(`/api/admin/users/${id}/recovery-link`, {
        method: 'POST',
      });
      setRecoveryPreview(res.recoveryPath);
      setFeedback({ type: 'ok', text: 'One-time password recovery link issued and logged in audit trail.' });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Could not issue recovery link.' });
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await apiFetch<{ message: string }>('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify(createForm),
      });
      setFeedback({ type: 'ok', text: res.message });
      setShowCreateModal(false);
      setCreateForm({
        ...createForm,
        firstName: '',
        middleName: '',
        lastName: '',
        institutionalId: '',
        username: '',
        email: '',
        password: '',
      });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Failed to create account.' });
    }
  }

  async function handleIssueRegistrarInvite(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setInvitePreview(null);
    try {
      const res = await apiFetch<{ message: string; inviteToken: string; inviteLink: string }>(
        '/api/admin/registrar-invitations',
        {
          method: 'POST',
          body: JSON.stringify(inviteForm),
        }
      );
      setInvitePreview({ token: res.inviteToken, link: res.inviteLink });
      setFeedback({ type: 'ok', text: res.message });
      setShowInviteModal(false);
      setInviteForm({
        firstName: '',
        middleName: '',
        lastName: '',
        institutionalId: '',
        email: '',
        officeUnit: 'Office of the College Registrar',
      });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Failed to issue registrar invitation.',
      });
    }
  }

  async function handleCreateAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch('/api/admin/announcements', {
        method: 'POST',
        body: JSON.stringify(annForm),
      });
      setAnnForm({ title: '', body: '', audience: 'all' });
      setFeedback({ type: 'ok', text: 'Announcement published.' });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Failed to post announcement.' });
    }
  }

  async function handleGradeApproval(submissionId: number, decision: 'approved' | 'rejected') {
    setFeedback(null);
    try {
      const res = await apiFetch<{ message: string }>(`/api/admin/grade-approvals/${submissionId}`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      setFeedback({ type: 'ok', text: res.message });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Approval action failed.' });
    }
  }

  const navItems: SidebarNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'registrations', label: 'Registration Requests', icon: UserCheck, badge: dash?.kpis.pendingRegistrations },
    { id: 'users', label: 'User Accounts', icon: Users },
    { id: 'students', label: 'Students', icon: GraduationCap, dividerBefore: true },
    { id: 'faculty', label: 'Faculty', icon: BookOpen },
    { id: 'courses', label: 'Courses & Subjects', icon: Layers },
    { id: 'grade-approval', label: 'Grade Approval', icon: ClipboardCheck, dividerBefore: true },
    { id: 'announcements', label: 'Announcements', icon: Megaphone, dividerBefore: true },
    { id: 'audit-logs', label: 'Audit Logs', icon: Activity },
    { id: 'profile-security', label: 'My Profile & Security', icon: Lock, dividerBefore: true },
  ];

  return (
    <PortalLayout
      portalSubtitle="College Grading Management System"
      roleLabel="Administrator"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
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

      {recoveryPreview && (
        <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-xs text-blue-950 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-bold">Generated Password Recovery Path: </span>
            <code className="font-mono-num bg-white px-2 py-0.5 rounded border border-blue-200">{recoveryPreview}</code>
          </div>
          <a href={recoveryPreview} className="font-semibold text-[#0e6df3] hover:underline">
            Open Reset Page →
          </a>
        </div>
      )}

      {invitePreview && (
        <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-xs text-blue-950 flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <div>
              <span className="font-bold">Registrar Invitation Token: </span>
              <code className="font-mono-num bg-white px-2 py-0.5 rounded border border-blue-200">
                {invitePreview.token}
              </code>
            </div>
            <div>
              <span className="font-bold">Activation Link: </span>
              <code className="font-mono-num bg-white px-2 py-0.5 rounded border border-blue-200">
                {invitePreview.link}
              </code>
            </div>
          </div>
          <a href={invitePreview.link} className="font-semibold text-[#0e6df3] hover:underline">
            Open Invite Link →
          </a>
        </div>
      )}

      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          {/* 4 Gradient KPI Cards matching Reference 1 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard
              gradient="from-[#0d6efd] to-[#0a58ca]"
              icon={<GraduationCap className="w-8 h-8 text-white/95" />}
              value={String(dash?.kpis.totalStudents ?? 0)}
              label="Registered Students"
              sub="Active institutional records"
            />
            <KpiCard
              gradient="from-[#19a85d] to-[#138548]"
              icon={<Users className="w-8 h-8 text-white/95" />}
              value={String(dash?.kpis.totalFaculty ?? 0)}
              label="Total Faculty"
              sub="Verified instructors"
            />
            <KpiCard
              gradient="from-[#7c3aed] to-[#5b21b6]"
              icon={<BookOpen className="w-8 h-8 text-white/95" />}
              value={String(dash?.kpis.totalCourses ?? 4)}
              label="Degree Programs"
              sub="BSCS · BSIT · BSBA · BSTM"
            />
            <KpiCard
              gradient="from-[#f59e0b] to-[#d97706]"
              icon={<ClipboardCheck className="w-8 h-8 text-white/95" />}
              value={`${dash?.kpis.pendingRegistrations ?? 0}`}
              label="Pending Approvals"
              sub="Awaiting admin review"
            />
          </div>

          {/* Row 2: Analytics Cards matching Reference 1 */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Academic Performance Line Chart */}
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-[#062558] flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[#0e6df3]" />
                  <span>Academic Performance</span>
                </h3>
                <div className="flex items-center gap-3 text-[11px] text-slate-600">
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#0e6df3]" /> This Sem
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-violet-400" /> Last Sem
                  </span>
                </div>
              </div>
              <svg viewBox="0 0 320 140" className="w-full h-36">
                {[25, 55, 85, 115].map((y) => (
                  <line key={y} x1="32" y1={y} x2="305" y2={y} stroke="#e2e8f0" strokeWidth="1" />
                ))}
                <polyline
                  fill="none"
                  stroke="#a78bfa"
                  strokeWidth="2.5"
                  points="60,82 170,66 280,50"
                />
                <polyline
                  fill="none"
                  stroke="#0e6df3"
                  strokeWidth="3"
                  points="60,64 170,48 280,32"
                />
                {[
                  { x: 60, y1: 64, y2: 82, l1: '72%', l2: '65%', name: '1st Midterm' },
                  { x: 170, y1: 48, y2: 66, l1: '78%', l2: '70%', name: '2nd Midterm' },
                  { x: 280, y1: 32, y2: 50, l1: '85%', l2: '76%', name: 'Finals' },
                ].map((pt) => (
                  <g key={pt.name}>
                    <circle cx={pt.x} cy={pt.y1} r="4" fill="#0e6df3" />
                    <circle cx={pt.x} cy={pt.y2} r="3.5" fill="#a78bfa" />
                    <text x={pt.x} y={pt.y1 - 8} textAnchor="middle" className="text-[10px] fill-[#062558] font-bold">
                      {pt.l1}
                    </text>
                    <text x={pt.x} y={132} textAnchor="middle" className="text-[10px] fill-slate-500">
                      {pt.name}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            {/* Grade Distribution Donut */}
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-[#062558] mb-4 flex items-center gap-2">
                <Award className="w-4 h-4 text-[#0e6df3]" />
                <span>Grade Distribution</span>
              </h3>
              <div className="flex items-center gap-5">
                <div className="relative w-32 h-32 shrink-0">
                  <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                    <circle cx="50" cy="50" r="38" fill="none" stroke="#e2e8f0" strokeWidth="14" />
                    <circle cx="50" cy="50" r="38" fill="none" stroke="#0e6df3" strokeWidth="14" strokeDasharray="96 239" />
                    <circle cx="50" cy="50" r="38" fill="none" stroke="#16a34a" strokeWidth="14" strokeDasharray="84 239" strokeDashoffset="-96" />
                    <circle cx="50" cy="50" r="38" fill="none" stroke="#f59e0b" strokeWidth="14" strokeDasharray="36 239" strokeDashoffset="-180" />
                    <circle cx="50" cy="50" r="38" fill="none" stroke="#ef4444" strokeWidth="14" strokeDasharray="23 239" strokeDashoffset="-216" />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-lg font-extrabold text-[#062558] tabular-nums">
                      {dash?.kpis.submissionRate ?? 92}%
                    </span>
                    <span className="text-[10px] text-slate-500 leading-tight">Passing Rate</span>
                  </div>
                </div>
                <div className="space-y-1.5 text-xs flex-1">
                  <LegendRow color="bg-[#0e6df3]" label="Excellent (1.0–1.5)" pct="40%" />
                  <LegendRow color="bg-emerald-600" label="Very Good (1.6–2.0)" pct="35%" />
                  <LegendRow color="bg-amber-500" label="Good (2.1–2.5)" pct="15%" />
                  <LegendRow color="bg-red-500" label="Below Avg / Inc." pct="10%" />
                </div>
              </div>
            </div>

            {/* Grade Submission Statistics Bar Chart */}
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-[#062558] mb-4 flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#0e6df3]" />
                <span>Grade Submission by Program</span>
              </h3>
              <div className="h-36 flex items-end justify-around gap-3 pt-4 border-b border-slate-200">
                {[
                  { code: 'BSCS', onTime: 95, late: 5 },
                  { code: 'BSIT', onTime: 93, late: 7 },
                  { code: 'BSBA', onTime: 90, late: 10 },
                  { code: 'BSTM', onTime: 88, late: 12 },
                ].map((bar) => (
                  <div key={bar.code} className="flex flex-col items-center gap-1 flex-1 h-full justify-end">
                    <div className="flex items-end gap-1 h-24">
                      <div
                        className="w-5 rounded-t bg-[#0e6df3]"
                        style={{ height: `${bar.onTime}%` }}
                        title={`On time: ${bar.onTime}%`}
                      />
                      <div
                        className="w-3 rounded-t bg-amber-500"
                        style={{ height: `${Math.max(10, bar.late * 2)}%` }}
                        title={`Late: ${bar.late}%`}
                      />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-700">{bar.code}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Row 3: Notice Board, Academic Events, Recent Audit Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-[#062558]">Notice Board</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('announcements')}
                  className="text-xs font-semibold text-[#0e6df3] hover:underline cursor-pointer"
                >
                  Manage →
                </button>
              </div>
              <div className="space-y-3">
                {(dash?.announcements || []).slice(0, 3).map((a) => (
                  <div key={a.id} className="pb-2.5 border-b border-slate-100 last:border-none last:pb-0">
                    <p className="text-xs font-bold text-slate-900">{a.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{a.body}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-[#062558] mb-3 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#0e6df3]" />
                <span>Upcoming Academic Events</span>
              </h3>
              <div className="space-y-3 text-xs">
                <EventRow date="NOV 15" title="Midterm Examinations" sub="AY 2025–2026 · 1st Semester" />
                <EventRow date="NOV 20" title="Grade Encoding Deadline" sub="Faculty Portal Submission" />
                <EventRow date="DEC 01" title="Start of Final Examinations" sub="All Degree Programs" />
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-[#062558]">Recent Audit Activities</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('audit-logs')}
                  className="text-xs font-semibold text-[#0e6df3] hover:underline cursor-pointer"
                >
                  View All →
                </button>
              </div>
              <div className="space-y-2.5 text-xs">
                {(dash?.recentActivities || []).slice(0, 4).map((act) => (
                  <div key={act.id} className="flex items-start justify-between gap-2 pb-2 border-b border-slate-100 last:border-none">
                    <div>
                      <p className="font-semibold text-slate-800">{act.action.replaceAll('_', ' ')}</p>
                      <p className="text-[11px] text-slate-500 capitalize">
                        {act.first_name ? `${act.first_name} ${act.last_name}` : act.actor_role}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono-num text-slate-400 shrink-0">
                      {act.created_at.slice(0, 10)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Row 4: Program Enrollment Table + Campus Banner */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-[#062558]">Program Enrollment Overview</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('registrations')}
                  className="text-xs font-semibold text-[#0e6df3] hover:underline cursor-pointer"
                >
                  Review Queue →
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <th className="py-2.5 px-3 font-semibold">Program</th>
                      <th className="py-2.5 px-3 font-semibold">Degree Description</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Registered Students</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(dash?.programStats || []).map((p) => (
                      <tr key={p.program} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-bold text-[#062558]">{p.program}</td>
                        <td className="py-2.5 px-3 text-slate-700">{p.programName}</td>
                        <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-slate-900">
                          {p.enrolledStudents}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="relative rounded-xl overflow-hidden border border-slate-200 min-h-[180px] flex items-end p-5 text-white">
              <img
                src="/src/assets/images/mdc_campus_banner_1795667061988.jpg"
                alt="Metro Dumaguete College Campus"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div
                className="absolute inset-0"
                style={{
                  background: 'linear-gradient(120deg, rgba(6,37,88,0.85) 0%, rgba(14,109,243,0.55) 100%)',
                }}
              />
              <div className="relative z-10">
                <p className="text-base font-bold italic leading-snug">
                  “Excellence in Education, Building a Brighter Future”
                </p>
                <p className="text-xs text-blue-100 mt-1">Metro Dumaguete College</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'registrations' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-bold text-[#062558]">Registration Approval Queue</h2>
              <p className="text-xs text-slate-500">
                Review Student and Faculty registration requests before granting portal access.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-[#062558] text-white">
                  <th className="py-2.5 px-3 font-semibold">Applicant</th>
                  <th className="py-2.5 px-3 font-semibold">Role</th>
                  <th className="py-2.5 px-3 font-semibold">Institutional ID</th>
                  <th className="py-2.5 px-3 font-semibold">Email</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {registrations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No registration requests submitted yet.
                    </td>
                  </tr>
                ) : (
                  registrations.map((reg) => (
                    <tr key={reg.id} className="hover:bg-slate-50">
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-900">
                          {reg.first_name} {reg.last_name}
                        </p>
                        <p className="text-[11px] text-slate-500">@{reg.username}</p>
                      </td>
                      <td className="py-3 px-3 capitalize font-medium text-[#062558]">{reg.requested_role}</td>
                      <td className="py-3 px-3 font-mono-num text-slate-700">{reg.institutional_id}</td>
                      <td className="py-3 px-3 text-slate-700">
                        <p>{reg.email}</p>
                        <span className="text-[10px] text-slate-500">
                          {reg.email_verified ? 'Email verified' : 'Email unverified'}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <StatusText status={reg.status} />
                      </td>
                      <td className="py-3 px-3 text-right space-x-2 whitespace-nowrap">
                        {reg.status === 'pending' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleReviewRegistration(reg.id, 'approved')}
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleReviewRegistration(reg.id, 'rejected')}
                              className="inline-flex items-center gap-1 rounded-md bg-red-600 hover:bg-red-700 text-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>
                          </>
                        ) : (
                          <span className="text-[11px] text-slate-400">Reviewed</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(activeTab === 'users' || activeTab === 'students' || activeTab === 'faculty') && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-bold text-[#062558]">
                {activeTab === 'students'
                  ? 'Student Accounts'
                  : activeTab === 'faculty'
                    ? 'Faculty Accounts'
                    : 'Institutional User Account Management'}
              </h2>
              <p className="text-xs text-slate-500">
                Create Registrar or Administrator accounts, manage account statuses, or issue recovery links.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowInviteModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#0e6df3] bg-[#EAF2FF] hover:bg-blue-100 text-[#092653] px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <KeyRound className="w-4 h-4 text-[#0e6df3]" />
                <span>Invite Registrar</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0e6df3] hover:bg-[#0a58ca] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                <span>Create Account (Registrar / Staff / Student)</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-[#062558] text-white">
                  <th className="py-2.5 px-3 font-semibold">Name</th>
                  <th className="py-2.5 px-3 font-semibold">ID</th>
                  <th className="py-2.5 px-3 font-semibold">Role</th>
                  <th className="py-2.5 px-3 font-semibold">Email</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Account Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usersList
                  .filter((u) => {
                    if (activeTab === 'students') return u.role === 'student';
                    if (activeTab === 'faculty') return u.role === 'faculty';
                    return true;
                  })
                  .map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-900">
                          {u.first_name} {u.last_name}
                        </p>
                        <p className="text-[11px] text-slate-500">@{u.username}</p>
                      </td>
                      <td className="py-3 px-3 font-mono-num text-slate-700">{u.institutional_id}</td>
                      <td className="py-3 px-3 capitalize font-semibold text-[#062558]">{u.role}</td>
                      <td className="py-3 px-3 text-slate-700">{u.email}</td>
                      <td className="py-3 px-3">
                        <StatusText status={u.status} />
                      </td>
                      <td className="py-3 px-3 text-right space-x-1.5 whitespace-nowrap">
                        {u.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => void handleUpdateUserStatus(u.id, 'approved')}
                            className="rounded bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-1 text-[11px] font-semibold cursor-pointer"
                          >
                            Activate
                          </button>
                        )}
                        {u.status === 'approved' && (
                          <button
                            type="button"
                            onClick={() => void handleUpdateUserStatus(u.id, 'suspended')}
                            className="rounded bg-amber-600 hover:bg-amber-700 text-white px-2 py-1 text-[11px] font-semibold cursor-pointer"
                          >
                            Suspend
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleIssueRecoveryLink(u.id)}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-2 py-1 text-[11px] font-semibold cursor-pointer"
                        >
                          <KeyRound className="w-3 h-3" />
                          <span>Reset Link</span>
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'courses' && academic && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-lg font-bold text-[#062558] mb-3">Degree Programs & Courses</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {academic.courses.map((c) => (
                <div key={c.id} className="rounded-lg border border-slate-200 p-4 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-[#062558]">{c.code} · {c.name}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{c.department}</p>
                  </div>
                  <span className="text-xs font-mono-num font-bold text-[#0e6df3]">{c.total_units} units</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-[#062558] mb-3">Subject Catalog (AY 2025–2026)</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <th className="py-2 px-3">Code</th>
                    <th className="py-2 px-3">Subject Title</th>
                    <th className="py-2 px-3">Program</th>
                    <th className="py-2 px-3">Year Level</th>
                    <th className="py-2 px-3 text-right">Units</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {academic.subjects.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2 px-3 font-mono-num font-semibold text-[#062558]">{s.code}</td>
                      <td className="py-2 px-3 text-slate-800">{s.title}</td>
                      <td className="py-2 px-3 font-semibold text-slate-700">{s.course_code}</td>
                      <td className="py-2 px-3 text-slate-600">{s.year_level}</td>
                      <td className="py-2 px-3 text-right font-mono-num">{s.units}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'grade-approval' && academic && (
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-lg font-bold text-[#062558] mb-3">Grade Submission Approvals</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-[#062558] text-white">
                  <th className="py-2.5 px-3">Subject</th>
                  <th className="py-2.5 px-3">Section</th>
                  <th className="py-2.5 px-3">Faculty</th>
                  <th className="py-2.5 px-3">Students</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {academic.gradeSubmissions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No grade submissions awaiting approval yet.
                    </td>
                  </tr>
                ) : (
                  academic.gradeSubmissions.map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-50">
                      <td className="py-3 px-3 font-semibold text-slate-900">
                        {sub.subject_code} – {sub.subject_title}
                      </td>
                      <td className="py-3 px-3">{sub.section_code}</td>
                      <td className="py-3 px-3">{sub.faculty_name}</td>
                      <td className="py-3 px-3 font-mono-num">{sub.total_students}</td>
                      <td className="py-3 px-3 capitalize font-semibold">{sub.status}</td>
                      <td className="py-3 px-3 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => void handleGradeApproval(sub.id, 'approved')}
                          className="rounded bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleGradeApproval(sub.id, 'rejected')}
                          className="rounded bg-amber-600 hover:bg-amber-700 text-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                        >
                          Return
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'announcements' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form onSubmit={handleCreateAnnouncement} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#062558]">Publish Institutional Announcement</h2>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
              <input
                type="text"
                required
                value={annForm.title}
                onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Target Audience</label>
              <select
                value={annForm.audience}
                onChange={(e) => setAnnForm({ ...annForm, audience: e.target.value as 'all' | 'student' | 'faculty' | 'registrar' })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="all">All Portals</option>
                <option value="student">Students Only</option>
                <option value="faculty">Faculty Only</option>
                <option value="registrar">Registrar Only</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Message</label>
              <textarea
                rows={4}
                required
                value={annForm.body}
                onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-[#0e6df3] hover:bg-[#0a58ca] text-white text-xs font-semibold py-2.5 cursor-pointer"
            >
              Publish Announcement
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#062558]">Published Announcements</h3>
            <div className="divide-y divide-slate-100">
              {(academic?.announcements || []).map((a) => (
                <div key={a.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900">{a.title}</p>
                    <span className="text-[11px] capitalize text-[#0e6df3] font-semibold">
                      Audience: {a.audience}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{a.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'audit-logs' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#062558] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#0e6df3]" />
              <span>System Audit Logs</span>
            </h2>
            <span className="text-xs text-slate-500">{auditLogs.length} entries recorded</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-[#062558] text-white">
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">Actor</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3">Target</th>
                  <th className="py-2.5 px-3">IP Address</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono-num text-slate-600">{log.created_at}</td>
                    <td className="py-2.5 px-3">
                      <span className="font-semibold text-slate-900">
                        {log.first_name ? `${log.first_name} ${log.last_name}` : 'System'}
                      </span>{' '}
                      <span className="text-slate-500 capitalize">({log.actor_role})</span>
                    </td>
                    <td className="py-2.5 px-3 font-mono-num text-[#062558] font-semibold">{log.action}</td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {log.target_type} {log.target_id ? `#${log.target_id}` : ''}
                    </td>
                    <td className="py-2.5 px-3 font-mono-num text-slate-500">{log.ip_address}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'profile-security' && <AccountSecurityView />}

      {/* Create User Account Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-[#062558] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#0e6df3]" />
                <span>Provision Institutional Account</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Account Role *</label>
                <select
                  value={createForm.role}
                  onChange={(e) =>
                    setCreateForm({
                      ...createForm,
                      role: e.target.value as 'registrar' | 'administrator' | 'faculty' | 'student',
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="registrar">Registrar (Admin-Created Only)</option>
                  <option value="administrator">Administrator (Admin-Created Only)</option>
                  <option value="faculty">Faculty</option>
                  <option value="student">Student</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    value={createForm.firstName}
                    onChange={(e) => setCreateForm({ ...createForm, firstName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={createForm.lastName}
                    onChange={(e) => setCreateForm({ ...createForm, lastName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Institutional ID *</label>
                  <input
                    type="text"
                    required
                    placeholder="REG-2025-01"
                    value={createForm.institutionalId}
                    onChange={(e) => setCreateForm({ ...createForm, institutionalId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Username *</label>
                  <input
                    type="text"
                    required
                    placeholder="msantos.reg"
                    value={createForm.username}
                    onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    placeholder="registrar@mdc.edu.ph"
                    value={createForm.email}
                    onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Number *</label>
                  <input
                    type="text"
                    required
                    value={createForm.contactNumber}
                    onChange={(e) => setCreateForm({ ...createForm, contactNumber: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {createForm.role === 'student' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Program</label>
                    <select
                      value={createForm.courseCode}
                      onChange={(e) =>
                        setCreateForm({
                          ...createForm,
                          courseCode: e.target.value as 'BSCS' | 'BSIT' | 'BSBA' | 'BSTM',
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      {COURSES_LIST.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Year Level</label>
                    <select
                      value={createForm.yearLevel}
                      onChange={(e) =>
                        setCreateForm({
                          ...createForm,
                          yearLevel: e.target.value as '1st Year' | '2nd Year' | '3rd Year' | '4th Year',
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      {YEAR_LEVELS.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Initial Password * (min 8 chars, mixed case, number, special char)
                </label>
                <input
                  type="password"
                  required
                  value={createForm.password}
                  onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0e6df3] hover:bg-[#0a58ca] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Create & Authorize Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Registrar Invitation Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-[#062558] flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#0e6df3]" />
                <span>Issue Registrar Invitation</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleIssueRegistrarInvite} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    value={inviteForm.firstName}
                    onChange={(e) => setInviteForm({ ...inviteForm, firstName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={inviteForm.lastName}
                    onChange={(e) => setInviteForm({ ...inviteForm, lastName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Registrar ID *</label>
                  <input
                    type="text"
                    required
                    placeholder="REG-2025-02"
                    value={inviteForm.institutionalId}
                    onChange={(e) => setInviteForm({ ...inviteForm, institutionalId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Office Unit</label>
                  <input
                    type="text"
                    value={inviteForm.officeUnit}
                    onChange={(e) => setInviteForm({ ...inviteForm, officeUnit: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Invited Email Address (Gmail or Institutional) *
                </label>
                <input
                  type="email"
                  required
                  placeholder="registrar.staff@gmail.com"
                  value={inviteForm.email}
                  onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0e6df3] hover:bg-[#0a58ca] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Generate Invitation Token
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PortalLayout>
  );
}

function KpiCard({
  gradient,
  icon,
  value,
  label,
  sub,
}: {
  gradient: string;
  icon: React.ReactNode;
  value: string;
  label: string;
  sub: string;
}) {
  return (
    <div className={`rounded-xl bg-gradient-to-br ${gradient} text-white p-5 shadow-sm flex items-center justify-between gap-4`}>
      <div className="flex items-center gap-3.5">
        <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
          {icon}
        </div>
        <div>
          <p className="text-2xl font-extrabold tabular-nums leading-none">{value}</p>
          <p className="text-xs font-semibold text-white/95 mt-1">{label}</p>
          <p className="text-[11px] text-white/75 mt-0.5">{sub}</p>
        </div>
      </div>
    </div>
  );
}

function LegendRow({ color, label, pct }: { color: string; label: string; pct: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-slate-600">
        <span className={`w-2.5 h-2.5 rounded-full ${color}`} />
        <span>{label}</span>
      </span>
      <span className="font-mono-num font-bold text-slate-900">{pct}</span>
    </div>
  );
}

function EventRow({ date, title, sub }: { date: string; title: string; sub: string }) {
  return (
    <div className="flex items-start gap-3 pb-2.5 border-b border-slate-100 last:border-none last:pb-0">
      <div className="w-11 text-center shrink-0 font-bold text-[#062558] text-[11px] bg-slate-100 rounded-md py-1">
        {date}
      </div>
      <div>
        <p className="font-semibold text-slate-900">{title}</p>
        <p className="text-[11px] text-slate-500">{sub}</p>
      </div>
    </div>
  );
}

function StatusText({ status }: { status: string }) {
  const styles: Record<string, string> = {
    approved: 'text-emerald-700 font-semibold',
    pending: 'text-amber-600 font-semibold',
    rejected: 'text-red-600 font-semibold',
    suspended: 'text-red-700 font-semibold',
    inactive: 'text-slate-500 font-semibold',
  };
  return <span className={`capitalize ${styles[status] || 'text-slate-700'}`}>{status}</span>;
}
