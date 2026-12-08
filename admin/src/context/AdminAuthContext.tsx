import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest, ApiError } from '../lib/api';
import type { AdminUser } from '../types';

export type LoginFlowStage = 'unauthenticated' | 'pin_required' | 'mfa_required' | 'authenticated';

interface AdminAuthContextValue {
  admin: AdminUser | null;
  stage: LoginFlowStage;
  loading: boolean;
  sessionCheckError: string | null;
  refreshSession: () => Promise<void>;
  loginWithPin: (pin: string) => Promise<LoginFlowStage>;
  loginPassword: (email: string, password: string) => Promise<LoginFlowStage>;
  verifyPin: (pin: string) => Promise<LoginFlowStage>;
  verifyMfa: (code: string) => Promise<LoginFlowStage>;
  logout: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [stage, setStage] = useState<LoginFlowStage>('unauthenticated');
  const [loading, setLoading] = useState(true);
  const [sessionCheckError, setSessionCheckError] = useState<string | null>(null);

  const refreshSession = useCallback(async () => {
    try {
      const data = await apiRequest<{ stage: LoginFlowStage; admin: AdminUser }>('/api/admin/auth/me');
      setAdmin(data.admin);
      setStage(data.stage);
      setSessionCheckError(null);
    } catch (error) {
      setAdmin(null);
      setStage('unauthenticated');
      setSessionCheckError(error instanceof ApiError && (error.status === 401 || error.status === 403)
        ? null
        : error instanceof Error ? error.message : 'We couldn’t check your admin session. You can still sign in.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const loginWithPin = useCallback(async (pin: string) => {
    const res = await apiRequest<{ stage: LoginFlowStage; admin: AdminUser }>('/api/admin/auth/pin-login', {
      method: 'POST',
      body: { pin },
    });
    setAdmin(res.admin);
    setStage(res.stage);
    setSessionCheckError(null);
    return res.stage;
  }, []);

  const loginPassword = useCallback(async (email: string, password: string) => {
    const res = await apiRequest<{ stage: LoginFlowStage; admin: AdminUser }>('/api/admin/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    setAdmin(res.admin);
    setStage(res.stage);
    setSessionCheckError(null);
    return res.stage;
  }, []);

  const verifyPin = useCallback(async (pin: string) => {
    const res = await apiRequest<{ stage: LoginFlowStage; admin: AdminUser }>('/api/admin/auth/verify-pin', {
      method: 'POST',
      body: { pin },
    });
    setAdmin(res.admin);
    setStage(res.stage);
    setSessionCheckError(null);
    return res.stage;
  }, []);

  const verifyMfa = useCallback(async (code: string) => {
    const res = await apiRequest<{ stage: LoginFlowStage; admin: AdminUser }>('/api/admin/auth/verify-mfa', {
      method: 'POST',
      body: { code },
    });
    setAdmin(res.admin);
    setStage(res.stage);
    setSessionCheckError(null);
    return res.stage;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/admin/auth/logout', { method: 'POST' });
    } catch {
      // Clear local auth state even if session already expired
    }
    setAdmin(null);
    setStage('unauthenticated');
    setSessionCheckError(null);
  }, []);

  return (
    <AdminAuthContext.Provider
      value={{ admin, stage, loading, sessionCheckError, refreshSession, loginWithPin, loginPassword, verifyPin, verifyMfa, logout }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  return ctx;
}
