import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from './api';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  github: string;
  linkedin: string;
  portfolio: string;
  portfolioName: string;
  avatarPhoto: string;
  cardPrompts: string[];
  twoFactorEnabled: boolean;
  createdAt: string;
}

export type LoginResult =
  | { requiresTwoFactor: false }
  | { requiresTwoFactor: true; challengeToken: string; emailHint: string };

export interface UpdateProfileInput {
  name: string;
  email: string;
  phone: string;
  github: string;
  linkedin: string;
  portfolio: string;
  portfolioName: string;
  avatarPhoto?: string;
  cardPrompts?: string[];
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string, remember: boolean) => Promise<LoginResult>;
  verifyTwoFactor: (challengeToken: string, code: string) => Promise<void>;
  resendTwoFactor: (challengeToken: string) => Promise<{ emailHint: string }>;
  updateProfile: (input: UpdateProfileInput) => Promise<AuthUser>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  setTwoFactor: (enabled: boolean) => Promise<AuthUser>;
  requestAccountDeletion: () => Promise<{ challengeToken: string; emailHint: string }>;
  confirmAccountDeletion: (challengeToken: string, code: string) => Promise<void>;
  register: (input: {
    name: string;
    email: string;
    password: string;
    acceptedTerms: boolean;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await api<{ user: AuthUser | null }>('/auth/me');
      setUser(data.user);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  const login = useCallback(
    async (email: string, password: string, remember: boolean): Promise<LoginResult> => {
      const data = await api<
        | { user: AuthUser; requiresTwoFactor?: false }
        | { requiresTwoFactor: true; challengeToken: string; emailHint: string }
      >('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, remember }),
      });
      if ('requiresTwoFactor' in data && data.requiresTwoFactor) {
        return {
          requiresTwoFactor: true,
          challengeToken: data.challengeToken,
          emailHint: data.emailHint,
        };
      }
      setUser(data.user);
      return { requiresTwoFactor: false };
    },
    [],
  );

  const verifyTwoFactor = useCallback(async (challengeToken: string, code: string) => {
    const data = await api<{ user: AuthUser }>('/auth/login/verify-2fa', {
      method: 'POST',
      body: JSON.stringify({ challengeToken, code }),
    });
    setUser(data.user);
  }, []);

  const resendTwoFactor = useCallback(async (challengeToken: string) => {
    const data = await api<{ ok: boolean; emailHint: string }>('/auth/login/resend-2fa', {
      method: 'POST',
      body: JSON.stringify({ challengeToken }),
    });
    return { emailHint: data.emailHint };
  }, []);

  const updateProfile = useCallback(async (input: UpdateProfileInput) => {
    const data = await api<{ user: AuthUser }>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
    setUser(data.user);
    return data.user;
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    await api<{ ok: boolean }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  }, []);

  const setTwoFactor = useCallback(async (enabled: boolean) => {
    const data = await api<{ user: AuthUser }>('/auth/2fa', {
      method: 'PUT',
      body: JSON.stringify({ enabled }),
    });
    setUser(data.user);
    return data.user;
  }, []);

  const requestAccountDeletion = useCallback(async () => {
    const data = await api<{ ok: boolean; challengeToken: string; emailHint: string }>(
      '/auth/delete-account/request',
      { method: 'POST', body: JSON.stringify({}) },
    );
    return { challengeToken: data.challengeToken, emailHint: data.emailHint };
  }, []);

  const confirmAccountDeletion = useCallback(async (challengeToken: string, code: string) => {
    await api<{ ok: boolean }>('/auth/delete-account/confirm', {
      method: 'POST',
      body: JSON.stringify({ challengeToken, code }),
    });
    setUser(null);
  }, []);

  const register = useCallback(
    async (input: { name: string; email: string; password: string; acceptedTerms: boolean }) => {
      const data = await api<{ user: AuthUser }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      setUser(data.user);
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      verifyTwoFactor,
      resendTwoFactor,
      updateProfile,
      changePassword,
      setTwoFactor,
      requestAccountDeletion,
      confirmAccountDeletion,
      register,
      logout,
      refresh,
    }),
    [
      user,
      loading,
      login,
      verifyTwoFactor,
      resendTwoFactor,
      updateProfile,
      changePassword,
      setTwoFactor,
      requestAccountDeletion,
      confirmAccountDeletion,
      register,
      logout,
      refresh,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
