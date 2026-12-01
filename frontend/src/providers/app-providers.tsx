'use client';

import * as React from 'react';
import { ThemeProvider as NextThemesProvider } from 'next-themes';
import {
  keepPreviousData,
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { authApi } from '@/lib/api/auth.api';
import { ApiError } from '@/lib/api/api.errors';
import type { AuthSession, Plan, User } from '@/lib/api/api.types';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AudioDockProvider } from '@/providers/audio-dock-provider';

interface AuthContextValue {
  user: User | null;
  plan: Plan | null;
  loading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<AuthSession>;
  register: (name: string, email: string, password: string) => Promise<AuthSession>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

function AuthProviderInner({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<AuthSession | null>({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      try {
        return await authApi.me();
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          return null;
        }
        throw err;
      }
    },
    retry: false,
    staleTime: 60_000,
  });

  const login = React.useCallback(
    async (email: string, password: string) => {
      const session = await authApi.login({ email, password });
      queryClient.setQueryData(['auth', 'me'], session);
      return session;
    },
    [queryClient],
  );

  const register = React.useCallback(
    async (name: string, email: string, password: string) => {
      const session = await authApi.register({ name, email, password });
      queryClient.setQueryData(['auth', 'me'], session);
      return session;
    },
    [queryClient],
  );

  const logout = React.useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      queryClient.setQueryData(['auth', 'me'], null);
      queryClient.clear();
    }
  }, [queryClient]);

  const refreshSession = React.useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
  }, [queryClient]);

  const user = data?.user ?? null;
  const plan = data?.plan ?? null;

  return (
    <AuthContext.Provider
      value={{
        user,
        plan,
        loading: isLoading,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        login,
        register,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AppProviders');
  return ctx;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 45_000,
            gcTime: 10 * 60_000,
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
            placeholderData: keepPreviousData,
            retry: (failureCount, error) => {
              if (
                error instanceof ApiError &&
                error.status >= 400 &&
                error.status < 500
              ) {
                return false;
              }
              return failureCount < 1;
            },
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <NextThemesProvider
        attribute="class"
        defaultTheme="dark"
        enableSystem
        disableTransitionOnChange
      >
        <TooltipProvider>
          <AuthProviderInner>
            <AudioDockProvider>{children}</AudioDockProvider>
          </AuthProviderInner>
          <Toaster richColors position="bottom-right" />
        </TooltipProvider>
      </NextThemesProvider>
    </QueryClientProvider>
  );
}
