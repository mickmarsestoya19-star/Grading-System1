import React, { useEffect, useState } from 'react';
import {
  Bell,
  Calendar,
  ChevronDown,
  KeyRound,
  LogOut,
  Menu,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MdcCrest } from './MdcLogo';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../services/api';

export interface SidebarNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  dividerBefore?: boolean;
}

interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: string;
  is_read: number;
  created_at: string;
}

interface PortalLayoutProps {
  portalSubtitle: string;
  roleLabel: string;
  navItems: SidebarNavItem[];
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  showAcademicYearCard?: boolean;
  showCampusThumb?: boolean;
  children: React.ReactNode;
}

export function PortalLayout({
  portalSubtitle,
  roleLabel,
  navItems,
  activeTab,
  onSelectTab,
  showAcademicYearCard = false,
  showCampusThumb = false,
  children,
}: PortalLayoutProps) {
  const { user, logoutUser, unreadNotifications, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    if (notifOpen) {
      apiFetch<{ notifications: NotificationItem[] }>('/api/notifications')
        .then((res) => setNotifications(res.notifications))
        .catch(() => {});
    }
  }, [notifOpen]);

  async function markNotificationRead(id: number) {
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
      await refreshUser();
    } catch {
      // ignore
    }
  }

  async function handleSignOut() {
    await logoutUser();
    navigate('/', { replace: true });
  }

  const fullName = user ? `${user.firstName} ${user.lastName}` : 'MDC User';
  const initials = user
    ? `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase()
    : 'MD';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#062558] text-white select-none">
      {/* Brand Header */}
      <div className="px-5 py-5 flex flex-col items-center text-center border-b border-white/10">
        <MdcCrest size={58} />
        <span className="mt-2.5 text-lg font-extrabold tracking-wide text-white">MDC</span>
        <span className="text-[11px] font-medium text-blue-200">Metro Dumaguete College</span>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <React.Fragment key={item.id}>
              {item.dividerBefore && <div className="my-2.5 border-t border-white/10" />}
              <button
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#0e6df3] text-white shadow-sm'
                    : 'text-blue-100/90 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="rounded-full bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            </React.Fragment>
          );
        })}
      </nav>

      {/* Bottom Academic Year & Campus Footer */}
      {(showAcademicYearCard || showCampusThumb) && (
        <div className="p-3 space-y-3 border-t border-white/10">
          {showAcademicYearCard && (
            <div className="rounded-xl bg-white/10 border border-white/15 p-3 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                <Calendar className="w-4 h-4 text-blue-200" />
              </div>
              <div className="text-left leading-tight">
                <p className="text-[10px] text-blue-200">Academic Year</p>
                <p className="text-xs font-bold text-white tabular-nums">2025–2026</p>
                <p className="text-[10px] text-blue-100">1st Semester</p>
              </div>
            </div>
          )}
          {showCampusThumb && (
            <div className="rounded-xl overflow-hidden border border-white/15 h-20 relative">
              <img
                src="/src/assets/images/mdc_campus_banner_1795667061988.jpg"
                alt="Metro Dumaguete College"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-80"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f1f5f9]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 xl:w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] h-full z-10 shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="absolute top-3 right-3 text-white/80 hover:text-white p-1.5"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top White Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-[#062558] truncate">
                Metro Dumaguete College
              </h1>
              <p className="text-xs text-slate-500 truncate">{portalSubtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  setProfileOpen(false);
                }}
                className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadNotifications > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadNotifications}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl border border-slate-200 shadow-xl z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#062558]">Notifications</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-slate-400 hover:text-slate-600"
                    >
                      Close
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-slate-500 text-center">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => void markNotificationRead(n.id)}
                          className={`w-full text-left p-3.5 hover:bg-slate-50 transition-colors cursor-pointer ${
                            n.is_read ? 'opacity-70' : 'bg-blue-50/40'
                          }`}
                        >
                          <p className="text-xs font-semibold text-slate-900">{n.title}</p>
                          <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(!profileOpen);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 pl-2 pr-2.5 py-1.5 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
              >
                {user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={fullName}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover border border-slate-200"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#062558] text-white text-xs font-bold flex items-center justify-center">
                    {initials}
                  </div>
                )}
                <div className="hidden sm:block text-left leading-tight">
                  <p className="text-xs font-bold text-slate-900 truncate max-w-[140px]">{fullName}</p>
                  <p className="text-[11px] text-slate-500">{roleLabel}</p>
                </div>
                <ChevronDown className="w-4 h-4 text-slate-400" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl border border-slate-200 shadow-xl z-40 py-1.5">
                  <div className="px-3.5 py-2 border-b border-slate-100">
                    <p className="text-xs font-bold text-slate-900 truncate">{fullName}</p>
                    <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTab('profile-security');
                      setProfileOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <UserIcon className="w-3.5 h-3.5 text-[#0e6df3]" />
                    <span>My Profile & Account</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTab('profile-security');
                      setProfileOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-[#0e6df3]" />
                    <span>Change Password & Logins</span>
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 space-y-5 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        {/* Institutional Footer */}
        <footer className="bg-white border-t border-slate-200 px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>© 2025 Metro Dumaguete College. All rights reserved.</span>
          <span>MDC College Grading Management System</span>
        </footer>
      </div>
    </div>
  );
}
