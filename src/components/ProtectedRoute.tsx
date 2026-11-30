import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../shared/validation';
import { MdcCrest } from './MdcLogo';

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f1f5f9] flex flex-col items-center justify-center gap-4">
        <MdcCrest size={56} />
        <div className="text-center">
          <p className="text-sm font-semibold text-[#062558]">Verifying MDC Session</p>
          <p className="text-xs text-slate-500 mt-1">Checking institutional credentials and role permissions...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    let loginPath = '/login';
    if (allowedRoles.length === 1) {
      const role = allowedRoles[0];
      if (role === 'administrator') loginPath = '/admin/login';
      else if (role === 'registrar') loginPath = '/registrar/login';
      else if (role === 'faculty') loginPath = '/faculty/login';
      else loginPath = '/login';
    }
    return <Navigate to={loginPath} state={{ from: location.pathname }} replace />;
  }

  if (user.status !== 'approved') {
    if (user.status === 'pending') {
      return <Navigate to="/account/pending" replace />;
    }
    return <Navigate to={`/account/status?state=${user.status}`} replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to="/account/status?state=unauthorized" replace />;
  }

  return <>{children}</>;
}
