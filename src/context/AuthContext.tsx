import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiFetch,
  clearMemoryAuthToken,
  setMemoryAuthToken,
  type AuthUser,
} from '../services/api';

interface LoginResponse {
  token: string;
  expiresAt: string;
  redirectTo: string;
  user: AuthUser;
}

export type AuthLoginPortal = 'admin' | 'registrar' | 'faculty' | 'student' | 'shared';

interface AuthContextValue {
  user: AuthUser | null;
  unreadNotifications: number;
  loading: boolean;
  refreshUser: () => Promise<void>;
  loginUser: (
    portal: AuthLoginPortal,
    identifier: string,
    password: string,
    rememberMe: boolean
  ) => Promise<{ redirectTo: string; user: AuthUser }>;
  logoutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiFetch<{ user: AuthUser; unreadNotifications: number }>('/api/auth/me');
      setUser(data.user);
      setUnreadNotifications(data.unreadNotifications || 0);
    } catch {
      setUser(null);
      setUnreadNotifications(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const loginUser = useCallback(
    async (
      portal: AuthLoginPortal,
      identifier: string,
      password: string,
      rememberMe: boolean
    ) => {
      const endpointMap: Record<AuthLoginPortal, string> = {
        admin: '/api/auth/admin/login',
        registrar: '/api/auth/registrar/login',
        faculty: '/api/auth/faculty/login',
        student: '/api/auth/student/login',
        shared: '/api/auth/login',
      };
      const data = await apiFetch<LoginResponse>(endpointMap[portal], {
        method: 'POST',
        body: JSON.stringify({ identifier, password, rememberMe }),
      });
      setMemoryAuthToken(data.token);
      setUser(data.user);
      return { redirectTo: data.redirectTo, user: data.user };
    },
    []
  );

  const logoutUser = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore if already expired
    } finally {
      clearMemoryAuthToken();
      setUser(null);
      setUnreadNotifications(0);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        unreadNotifications,
        loading,
        refreshUser,
        loginUser,
        logoutUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
