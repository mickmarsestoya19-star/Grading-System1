import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { AuthShell, type AuthFeatureItem } from './AuthShell';
import { MdcCrest } from './MdcLogo';

export interface RegistrationFeatureCard {
  icon: React.ComponentType<{ className?: string }>;
  iconContainerClass?: string;
  iconClass: string;
  title: string;
  description: string;
}

interface RegistrationShellProps {
  heroTitle: string;
  heroSubtitle: string;
  heroBackgroundUrl?: string;
  features: RegistrationFeatureCard[];
  cardEyebrow: string;
  cardTitle: string;
  cardDescription: string;
  signInPath: string;
  signInLabel: string;
  children: React.ReactNode;
}

export function RegistrationShell({
  heroTitle,
  heroSubtitle,
  heroBackgroundUrl,
  features,
  cardEyebrow,
  cardTitle,
  cardDescription,
  signInPath,
  signInLabel,
  children,
}: RegistrationShellProps) {
  const mappedFeatures: AuthFeatureItem[] = features.map((item) => ({
    icon: item.icon,
    iconColorClass: item.iconClass,
    title: item.title,
    description: item.description,
  }));

  return (
    <AuthShell
      wide
      hideFooterPortalLinks
      portalBadge="METRO DUMAGUETE COLLEGE"
      portalTitle={heroTitle}
      portalSubtitle={heroSubtitle}
      heroBackgroundUrl={heroBackgroundUrl}
      welcomePortalName={cardTitle}
      welcomePortalDetail={cardEyebrow}
      features={mappedFeatures}
    >
      {/* Registration Card Header */}
      <div className="pb-5 border-b border-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#EAF2FF] border border-[#1264ED]/20 flex items-center justify-center shrink-0">
              <MdcCrest size={38} />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#1264ED]">{cardEyebrow}</p>
              <h1 className="text-xl sm:text-2xl font-bold text-[#092653] leading-tight">
                {cardTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={signInPath}
              className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-semibold text-slate-600 hover:text-[#1264ED] transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{signInLabel}</span>
            </Link>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <Link
              to="/"
              className="text-xs sm:text-[13px] font-semibold text-[#092653] hover:text-[#1264ED] transition-colors whitespace-nowrap"
            >
              All Portals
            </Link>
          </div>
        </div>

        <p className="mt-3 text-xs sm:text-[13px] text-slate-600 leading-relaxed">
          {cardDescription}
        </p>
      </div>

      {children}

      <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-center gap-1.5 text-xs text-slate-600">
        <span>Already have an account?</span>
        <Link
          to={signInPath}
          className="font-semibold text-[#1264ED] hover:text-[#092653] hover:underline"
        >
          Sign In
        </Link>
      </div>
    </AuthShell>
  );
}
