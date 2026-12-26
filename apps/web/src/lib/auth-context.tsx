import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { AuthResponse, MembershipSummary } from '@documind/contracts';
import { apiFetch, configureApiClient } from './api-client';

interface AuthState {
  isBootstrapping: boolean;
  accessToken: string | null;
  user: AuthResponse['user'] | null;
  memberships: MembershipSummary[];
  activeOrganizationId: string | null;
}

interface AuthContextValue extends AuthState {
  activeMembership: MembershipSummary | null;
  setAuthSession: (auth: AuthResponse) => void;
  switchOrganization: (orgId: string) => Promise<void>;
  refreshUserSession: () => Promise<string | null>;
  logout: () => Promise<void>;
}

const ACTIVE_ORG_STORAGE_KEY = 'documind_active_org_id';

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    isBootstrapping: true,
    accessToken: null,
    user: null,
    memberships: [],
    activeOrganizationId: localStorage.getItem(ACTIVE_ORG_STORAGE_KEY),
  });

  const tokenRef = useRef<string | null>(state.accessToken);
  const orgRef = useRef<string | null>(state.activeOrganizationId);
  tokenRef.current = state.accessToken;
  orgRef.current = state.activeOrganizationId;

  const setAuthSession = useCallback((auth: AuthResponse) => {
    const savedOrg = localStorage.getItem(ACTIVE_ORG_STORAGE_KEY);
    const hasSavedOrg = savedOrg && auth.memberships.some((m) => m.organizationId === savedOrg);
    const resolvedOrg = hasSavedOrg
      ? savedOrg
      : (auth.activeOrganizationId ?? auth.memberships[0]?.organizationId ?? null);

    if (resolvedOrg) {
      localStorage.setItem(ACTIVE_ORG_STORAGE_KEY, resolvedOrg);
    } else {
      localStorage.removeItem(ACTIVE_ORG_STORAGE_KEY);
    }

    tokenRef.current = auth.accessToken;
    orgRef.current = resolvedOrg;
    setState({
      isBootstrapping: false,
      accessToken: auth.accessToken,
      user: auth.user,
      memberships: auth.memberships,
      activeOrganizationId: resolvedOrg,
    });
  }, []);

  const refreshUserSession = useCallback(async (): Promise<string | null> => {
    try {
      const auth = await apiFetch<AuthResponse>('/auth/refresh', {
        method: 'POST',
        skipAuth: true,
      });
      setAuthSession(auth);
      return auth.accessToken;
    } catch {
      tokenRef.current = null;
      setState((prev) => ({
        ...prev,
        isBootstrapping: false,
        accessToken: null,
        user: null,
        memberships: [],
      }));
      return null;
    }
  }, [setAuthSession]);

  const switchOrganization = useCallback(async (orgId: string) => {
    await apiFetch(`/organizations/${orgId}/switch`, { method: 'POST' });
    localStorage.setItem(ACTIVE_ORG_STORAGE_KEY, orgId);
    orgRef.current = orgId;
    setState((prev) => ({ ...prev, activeOrganizationId: orgId }));
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    localStorage.removeItem(ACTIVE_ORG_STORAGE_KEY);
    tokenRef.current = null;
    orgRef.current = null;
    setState({
      isBootstrapping: false,
      accessToken: null,
      user: null,
      memberships: [],
      activeOrganizationId: null,
    });
  }, []);

  useEffect(() => {
    configureApiClient({
      getToken: () => tokenRef.current,
      getOrgId: () => orgRef.current,
      onRefresh: refreshUserSession,
    });
    void refreshUserSession();
  }, [refreshUserSession]);

  const activeMembership =
    state.memberships.find((m) => m.organizationId === state.activeOrganizationId) ?? null;

  return (
    <AuthContext.Provider
      value={{
        ...state,
        activeMembership,
        setAuthSession,
        switchOrganization,
        refreshUserSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
