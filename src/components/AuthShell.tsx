import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  BookOpenCheck,
  Clock,
  FileCheck2,
  GraduationCap,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { MdcCrest } from './MdcLogo';

export interface AuthFeatureItem {
  icon: React.ComponentType<{ className?: string }>;
  iconColorClass?: string;
  title: string;
  description: string;
}

interface AuthShellProps {
  portalTitle: string;
  portalSubtitle: string;
  portalBadge?: string;
  welcomePortalName?: string;
  welcomePortalDetail?: string;
  heroBackgroundUrl?: string;
  features?: AuthFeatureItem[];
  children: React.ReactNode;
  wide?: boolean;
  hideFooterPortalLinks?: boolean;
}

const DEFAULT_FEATURES: AuthFeatureItem[] = [
  {
    icon: GraduationCap,
    iconColorClass: 'text-amber-300',
    title: 'Academic Grades & Standing',
    description:
      'Review official Prelim, Midterm, and Final grades alongside unit-weighted GWA calculations.',
  },
  {
    icon: BookOpen,
    iconColorClass: 'text-sky-300',
    title: 'Enrollment & Study Load',
    description:
      'Access enrolled subjects, class schedules, room assignments, and official academic records.',
  },
  {
    icon: ShieldCheck,
    iconColorClass: 'text-emerald-300',
    title: 'Role-Based Institutional Security',
    description:
      'Dedicated portals for Students, Faculty, Registrars, and Administrators.',
  },
];

function formatHeaderClock(now: Date) {
  const timeText = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  const dateText = now
    .toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    })
    .toUpperCase();
  return { timeText, dateText };
}

export function MdcPortalHeader() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const { timeText, dateText } = formatHeaderClock(now);

  return (
    <header className="w-full bg-[#092653] text-white border-b border-[#073567] shadow-sm">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-3.5 min-w-0 group">
          <div className="w-11 h-11 rounded-full bg-white flex items-center justify-center shadow-sm shrink-0 p-0.5">
            <MdcCrest size={40} />
          </div>
          <div className="min-w-0">
            <p className="text-base sm:text-lg font-bold tracking-tight text-white leading-tight truncate">
              Metro Dumaguete College
            </p>
            <p className="text-[11px] font-semibold tracking-[0.1em] text-[#93C5FD] uppercase truncate">
              College Grading Management System · Academic Year 2025–2026
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-3 rounded-xl bg-[#073567] border border-white/15 px-3.5 py-2 shrink-0">
          <div className="text-right leading-tight">
            <p className="font-mono-num text-sm sm:text-base font-bold text-[#F4C430] tracking-wide">
              {timeText}
            </p>
            <p className="text-[10px] font-semibold tracking-wider text-blue-100/90">
              {dateText}
            </p>
          </div>
          <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-blue-100 shrink-0">
            <Clock className="w-4 h-4" />
          </div>
        </div>
      </div>
    </header>
  );
}

export function MdcPortalBottomInfo({
  hidePortalActionLinks = false,
}: {
  hidePortalActionLinks?: boolean;
}) {
  const portals = [
    {
      title: 'Student Portal',
      description:
        'View enrolled subject loads, Prelim/Midterm/Final grades, unit-weighted GWA, and cumulative academic history.',
      to: '/login',
      icon: GraduationCap,
      action: 'Student Sign In',
    },
    {
      title: 'Faculty Portal',
      description:
        'Manage assigned teaching loads, inspect section rosters, encode grades, and submit sheets to the Registrar.',
      to: '/faculty/login',
      icon: BookOpenCheck,
      action: 'Faculty Sign In',
    },
    {
      title: 'Registrar Portal',
      description:
        'Verify submitted class grade sheets, oversee student academic records, and process official transcripts.',
      to: '/registrar/login',
      icon: FileCheck2,
      action: 'Registrar Sign In',
    },
    {
      title: 'Administrator Portal',
      description:
        'Authorize Student and Faculty registrations, provision Registrar accounts, configure terms, and audit system logs.',
      to: '/admin/login',
      icon: Shield,
      action: 'Admin Sign In',
    },
  ];

  return (
    <section
      aria-label="Metro Dumaguete College System Information"
      className="bg-white rounded-2xl border border-[#E2E8F0] shadow-[0_8px_24px_-12px_rgba(9,38,83,0.08)] p-6 sm:p-8"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-5 border-b border-slate-100">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-[#092653]">
            Metro Dumaguete College – Academic Portal Directory
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Official College Grading Management System for BSCS, BSIT, BSBA, and BSTM academic programs.
          </p>
        </div>
        <span className="text-xs font-semibold text-[#1264ED] whitespace-nowrap shrink-0">
          Academic Year 2025–2026
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
        {portals.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="rounded-xl bg-[#F5F7FB] border border-[#E2E8F0] p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#EAF2FF] text-[#1264ED] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h4 className="text-sm font-bold text-[#092653]">{item.title}</h4>
                </div>
                <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">
                  {item.description}
                </p>
              </div>
              {!hidePortalActionLinks && (
                <Link
                  to={item.to}
                  className="mt-3 inline-flex items-center text-xs font-semibold text-[#1264ED] hover:text-[#092653] hover:underline"
                >
                  {item.action} →
                </Link>
              )}
            </div>
          );
        })}
      </div>

      <footer className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>© 2026 Metro Dumaguete College. All Rights Reserved.</span>
        <span>Excellence in Education, Building a Brighter Future</span>
      </footer>
    </section>
  );
}

export function AuthShell({
  portalTitle,
  portalSubtitle,
  portalBadge = 'METRO DUMAGUETE COLLEGE',
  welcomePortalName = 'MDC College Grading Management System',
  welcomePortalDetail = 'Official Academic Portal · Dumaguete City',
  heroBackgroundUrl = '/assets/aistudio/image_8c79a603.png',
  features = DEFAULT_FEATURES,
  children,
  wide = false,
  hideFooterPortalLinks = false,
}: AuthShellProps) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FB] text-[#172B4D]">
      <MdcPortalHeader />

      <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-10 space-y-6 lg:space-y-7">
        {/* Two-Column Main Authentication Grid */}
        <div
          className={`grid grid-cols-1 ${
            wide ? 'lg:grid-cols-12' : 'lg:grid-cols-12'
          } gap-6 lg:gap-7 items-stretch`}
        >
          {/* Left Column: Crisp White Login / Auth Card */}
          <section
            className={`${
              wide ? 'lg:col-span-7' : 'lg:col-span-5 xl:col-span-5'
            } order-1 flex flex-col`}
          >
            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-[0_10px_30px_-12px_rgba(9,38,83,0.12)] p-6 sm:p-8 flex-1 flex flex-col justify-center">
              {children}
            </div>
          </section>

          {/* Right Column: Dynamic Role Welcome Panel */}
          <aside
            className={`${
              wide ? 'lg:col-span-5' : 'lg:col-span-7 xl:col-span-7'
            } order-2 relative rounded-2xl overflow-hidden min-h-[400px] sm:min-h-[460px] lg:min-h-[560px] flex flex-col justify-between p-6 sm:p-8 lg:p-9 text-white shadow-[0_14px_34px_-12px_rgba(9,38,83,0.35)] transition-all duration-300`}
            style={{
              backgroundImage: `url('${heroBackgroundUrl}')`,
              backgroundSize: 'cover',
              backgroundPosition: 'center center',
              backgroundRepeat: 'no-repeat',
            }}
          >
            {/* Balanced Navy-Blue & Royal-Blue Overlay keeping MDC students & campus building clearly recognizable */}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(175deg, rgba(9, 38, 83, 0.84) 0%, rgba(18, 100, 237, 0.24) 46%, rgba(7, 53, 103, 0.84) 100%)',
              }}
            />

            {/* Upper Welcome Content */}
            <div className="relative z-10 max-w-xl">
              <p className="text-[11px] font-bold tracking-[0.16em] uppercase text-[#EAF2FF]/90">
                {portalBadge}
              </p>
              <h2 className="mt-2.5 text-2xl sm:text-3xl lg:text-[34px] font-bold leading-[1.15] tracking-tight text-white drop-shadow-sm [text-wrap:balance]">
                {portalTitle}
              </h2>
              <p className="mt-2.5 text-sm sm:text-[15px] text-white/95 leading-relaxed max-w-lg drop-shadow-sm">
                {portalSubtitle}
              </p>
            </div>

            {/* Bottom Frosted Institutional Portal Card (Preserves center visibility of MDC students) */}
            <div className="relative z-10 mt-28 sm:mt-36 lg:mt-40 rounded-xl bg-[#092653]/80 backdrop-blur-md border border-white/20 p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center gap-3 pb-3 border-b border-white/15">
                <div className="w-9 h-9 rounded-lg bg-[#1264ED]/40 border border-white/20 flex items-center justify-center shrink-0">
                  <GraduationCap className="w-4.5 h-4.5 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-200 truncate">
                    {welcomePortalDetail}
                  </p>
                  <p className="text-sm font-bold text-white truncate">{welcomePortalName}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {features.map((item) => {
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

        {/* Separate Bottom White Information Card */}
        <MdcPortalBottomInfo hidePortalActionLinks={hideFooterPortalLinks} />
      </main>
    </div>
  );
}
