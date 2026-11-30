'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { apiFetch, PlanInfo, UserProfile } from '@/lib/api';

interface AuthContextValue {
  token: string | null;
  user: UserProfile | null;
  plan: PlanInfo | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const TOKEN_KEY = 'voxforge_jwt';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [plan, setPlan] = useState<PlanInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async (overrideToken?: string | null) => {
    const activeToken =
      overrideToken !== undefined
        ? overrideToken
        : typeof window !== 'undefined'
          ? localStorage.getItem(TOKEN_KEY)
          : null;

    if (!activeToken) {
      setToken(null);
      setUser(null);
      setPlan(null);
      setLoading(false);
      return;
    }

    try {
      const data = await apiFetch<{ user: UserProfile; plan: PlanInfo }>(
        '/auth/me',
        { token: activeToken },
      );
      setToken(activeToken);
      setUser(data.user);
      setPlan(data.plan);
    } catch {
      if (typeof window !== 'undefined') {
        localStorage.removeItem(TOKEN_KEY);
      }
      setToken(null);
      setUser(null);
      setPlan(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (email: string, password: string) => {
    const res = await apiFetch<{
      accessToken: string;
      user: UserProfile;
      plan: PlanInfo;
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    localStorage.setItem(TOKEN_KEY, res.accessToken);
    setToken(res.accessToken);
    setUser(res.user);
    setPlan(res.plan);
  };

  const register = async (name: string, email: string, password: string) => {
    const res = await apiFetch<{
      accessToken: string;
      user: UserProfile;
      plan: PlanInfo;
    }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    localStorage.setItem(TOKEN_KEY, res.accessToken);
    setToken(res.accessToken);
    setUser(res.user);
    setPlan(res.plan);
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setPlan(null);
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        plan,
        loading,
        login,
        register,
        logout,
        refreshProfile: () => refreshProfile(),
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
