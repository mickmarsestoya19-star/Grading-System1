import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, KeyRound, ShieldCheck, History, Loader2, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiFetch } from '../services/api';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';

interface LoginHistoryRow {
  id: number;
  identifier_attempted: string;
  portal_type: string;
  success: number;
  failure_reason: string;
  ip_address: string;
  created_at: string;
}

export function AccountSecurityView() {
  const { user, refreshUser } = useAuth();
  const [profileForm, setProfileForm] = useState({
    firstName: user?.firstName || '',
    middleName: user?.middleName || '',
    lastName: user?.lastName || '',
    contactNumber: user?.contactNumber || '',
    gender: (user?.gender || 'Prefer not to say') as 'Male' | 'Female' | 'Prefer not to say',
    dateOfBirth: user?.dateOfBirth || '2000-01-01',
  });
  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [history, setHistory] = useState<LoginHistoryRow[]>([]);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [pwMsg, setPwMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    apiFetch<{ history: LoginHistoryRow[] }>('/api/auth/login-history')
      .then((res) => setHistory(res.history))
      .catch(() => {});
  }, []);

  async function handleProfileSave(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg(null);
    setSavingProfile(true);
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(profileForm),
      });
      await refreshUser();
      setProfileMsg({ type: 'ok', text: 'Personal profile details updated.' });
    } catch (err) {
      setProfileMsg({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Failed to update profile.',
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordSave(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    setSavingPw(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(pwForm),
      });
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPwMsg({ type: 'ok', text: res.message });
    } catch (err) {
      setPwMsg({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Failed to change password.',
      });
    } finally {
      setSavingPw(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#062558]">My Profile & Account Security</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Institutional ID: <span className="font-mono-num font-semibold text-slate-800">{user?.institutionalId}</span> · Role: <span className="capitalize font-semibold text-[#0e6df3]">{user?.role}</span>
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span className="font-semibold text-emerald-700">
            {user?.emailVerified ? 'Email Verified' : 'Email Pending Verification'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile Form */}
        <form onSubmit={handleProfileSave} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h3 className="text-sm font-bold text-[#062558] border-b border-slate-100 pb-2.5">
            Personal Profile Information
          </h3>
          {profileMsg && (
            <div
              className={`flex items-center gap-2 rounded-lg p-3 text-xs border ${
                profileMsg.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {profileMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
              <span>{profileMsg.text}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">First Name</label>
              <input
                type="text"
                value={profileForm.firstName}
                onChange={(e) => setProfileForm({ ...profileForm, firstName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Middle Name</label>
              <input
                type="text"
                value={profileForm.middleName}
                onChange={(e) => setProfileForm({ ...profileForm, middleName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Last Name</label>
              <input
                type="text"
                value={profileForm.lastName}
                onChange={(e) => setProfileForm({ ...profileForm, lastName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Number</label>
              <input
                type="text"
                value={profileForm.contactNumber}
                onChange={(e) => setProfileForm({ ...profileForm, contactNumber: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Gender</label>
              <select
                value={profileForm.gender}
                onChange={(e) => setProfileForm({ ...profileForm, gender: e.target.value as 'Male' | 'Female' | 'Prefer not to say' })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date of Birth</label>
              <input
                type="date"
                value={profileForm.dateOfBirth}
                onChange={(e) => setProfileForm({ ...profileForm, dateOfBirth: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0e6df3] hover:bg-[#0a58ca] text-white text-xs font-semibold py-2 px-4 cursor-pointer"
          >
            {savingProfile ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Save Profile</span>
          </button>
        </form>

        {/* Change Password Form */}
        <form onSubmit={handlePasswordSave} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h3 className="text-sm font-bold text-[#062558] border-b border-slate-100 pb-2.5 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#0e6df3]" />
            <span>Change Password</span>
          </h3>
          {pwMsg && (
            <div
              className={`flex items-center gap-2 rounded-lg p-3 text-xs border ${
                pwMsg.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {pwMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
              <span>{pwMsg.text}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password</label>
            <input
              type="password"
              required
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">New Password</label>
              <input
                type="password"
                required
                value={pwForm.newPassword}
                onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm New Password</label>
              <input
                type="password"
                required
                value={pwForm.confirmPassword}
                onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <PasswordStrengthMeter password={pwForm.newPassword} />

          <button
            type="submit"
            disabled={savingPw}
            className="inline-flex items-center gap-2 rounded-lg bg-[#062558] hover:bg-[#041b42] text-white text-xs font-semibold py-2 px-4 cursor-pointer"
          >
            {savingPw ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
            <span>Update Password</span>
          </button>
        </form>
      </div>

      {/* Personal Login History */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <History className="w-4 h-4 text-[#0e6df3]" />
          <h3 className="text-sm font-bold text-[#062558]">Recent Login Activity</h3>
        </div>
        <div className="overflow-x-auto mt-3">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <th className="py-2.5 px-3 font-semibold">Timestamp</th>
                <th className="py-2.5 px-3 font-semibold">Portal</th>
                <th className="py-2.5 px-3 font-semibold">Outcome</th>
                <th className="py-2.5 px-3 font-semibold">IP Address</th>
                <th className="py-2.5 px-3 font-semibold">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    No login records recorded yet.
                  </td>
                </tr>
              ) : (
                history.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono-num text-slate-700">{row.created_at}</td>
                    <td className="py-2.5 px-3 capitalize text-slate-700">{row.portal_type}</td>
                    <td className="py-2.5 px-3">
                      <span className={row.success ? 'text-emerald-700 font-semibold' : 'text-red-600 font-semibold'}>
                        {row.success ? 'Success' : 'Failed'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono-num text-slate-600">{row.ip_address}</td>
                    <td className="py-2.5 px-3 text-slate-500">{row.failure_reason || 'Authenticated'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
