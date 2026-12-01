'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { adminApi } from '@/lib/api/admin.api';
import { ApiError } from '@/lib/api/api.errors';
import type { PlanId, UserRole } from '@/lib/api/api.types';
import { useDebounce } from './use-debounce';

export function useAdminStats() {
  return useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: adminApi.getStats,
  });
}

export function useAdminUsers(pageSize = 20) {
  const [search, setSearch] = React.useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [planId, setPlanId] = React.useState('all');
  const [offset, setOffset] = React.useState(0);

  React.useEffect(() => {
    setOffset(0);
  }, [debouncedSearch, planId]);

  const query = useQuery({
    queryKey: ['admin', 'users', debouncedSearch, planId, offset],
    queryFn: () =>
      adminApi.listUsers({
        search: debouncedSearch.trim() || undefined,
        planId: planId === 'all' ? undefined : planId,
        limit: pageSize,
        offset,
      }),
  });

  return {
    query,
    search,
    setSearch,
    planId,
    setPlanId,
    offset,
    setOffset,
    pageSize,
  };
}

export type PendingWalletAction = {
  kind: 'topup' | 'debit';
  amountUsd: number;
  note: string;
};

export type PendingAdminAction =
  | { kind: 'plan'; planId: PlanId }
  | { kind: 'role'; role: UserRole }
  | { kind: 'status'; isActive: boolean }
  | { kind: 'resetUsage' };

export function useAdminUserDetail(userId: string) {
  const queryClient = useQueryClient();

  const detailQuery = useQuery({
    queryKey: ['admin', 'user', userId],
    queryFn: () => adminApi.getUserDetails(userId),
    enabled: Boolean(userId),
  });

  const plansQuery = useQuery({
    queryKey: ['admin', 'plans'],
    queryFn: adminApi.listPlans,
  });

  const walletMutation = useMutation({
    mutationFn: async (action: PendingWalletAction) => {
      if (action.kind === 'topup') {
        return adminApi.topUpUser(userId, {
          amountUsd: action.amountUsd,
          note: action.note || undefined,
        });
      }
      return adminApi.debitUser(userId, {
        amountUsd: action.amountUsd,
        note: action.note || undefined,
      });
    },
    onSuccess: async (res) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin', 'user', userId] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'users'] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'transactions'] }),
        queryClient.invalidateQueries({ queryKey: ['auth', 'me'] }),
        queryClient.invalidateQueries({ queryKey: ['billing', 'usage'] }),
        queryClient.invalidateQueries({ queryKey: ['billing', 'transactions'] }),
      ]);
      toast.success(res.message);
    },
    onError: (err) => {
      toast.error('Wallet operation failed', {
        description: err instanceof ApiError ? err.message : 'Request failed.',
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (action: PendingAdminAction) => {
      switch (action.kind) {
        case 'plan':
          return adminApi.updateUser(userId, { planId: action.planId });
        case 'role':
          return adminApi.updateUser(userId, { role: action.role });
        case 'status':
          return adminApi.updateUser(userId, { isActive: action.isActive });
        case 'resetUsage':
          return adminApi.updateUser(userId, { resetUsage: true });
      }
    },
    onSuccess: async (updated) => {
      queryClient.setQueryData(['admin', 'user', userId], updated);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin', 'user', userId] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'users'] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] }),
        queryClient.invalidateQueries({ queryKey: ['auth', 'me'] }),
        queryClient.invalidateQueries({ queryKey: ['billing', 'usage'] }),
      ]);
      toast.success('User account updated');
    },
    onError: (err) => {
      toast.error('Update failed', {
        description: err instanceof ApiError ? err.message : 'Request failed.',
      });
    },
  });

  return {
    detailQuery,
    plansQuery,
    walletMutation,
    updateMutation,
  };
}

export function useAdminPlans() {
  const queryClient = useQueryClient();

  const plansQuery = useQuery({
    queryKey: ['admin', 'plans'],
    queryFn: adminApi.listPlans,
  });

  const updatePlanMutation = useMutation({
    mutationFn: (vars: {
      id: string;
      priceMonthlyCents: number;
      monthlyCharLimit: number;
      rpmLimit: number;
      maxCharsPerRequest: number;
      maxApiKeys: number;
      description: string;
      features: string[];
    }) => {
      const { id, ...payload } = vars;
      return adminApi.updatePlan(id, payload);
    },
    onSuccess: async (updated) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin', 'plans'] }),
        queryClient.invalidateQueries({ queryKey: ['pricing', 'plans'] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'users'] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'user'] }),
        queryClient.invalidateQueries({ queryKey: ['auth', 'me'] }),
        queryClient.invalidateQueries({ queryKey: ['billing', 'usage'] }),
      ]);
      toast.success(`Updated "${updated.name}" plan`);
    },
    onError: (err) => {
      toast.error('Plan update failed', {
        description: err instanceof ApiError ? err.message : 'Invalid plan settings.',
      });
    },
  });

  return { plansQuery, updatePlanMutation };
}

export function useAdminTransactions(pageSize = 25) {
  const [type, setType] = React.useState('all');
  const [userFilter, setUserFilter] = React.useState('');
  const debouncedFilter = useDebounce(userFilter, 250);
  const [offset, setOffset] = React.useState(0);

  React.useEffect(() => {
    setOffset(0);
  }, [type, debouncedFilter]);

  const query = useQuery({
    queryKey: ['admin', 'transactions', type, debouncedFilter, offset],
    queryFn: () =>
      adminApi.listTransactions({
        type: type === 'all' ? undefined : type,
        userId: debouncedFilter.trim() || undefined,
        limit: pageSize,
        offset,
      }),
  });

  return {
    query,
    type,
    setType,
    userFilter,
    setUserFilter,
    offset,
    setOffset,
    pageSize,
  };
}

export function useAdminGenerations(pageSize = 20) {
  const [userFilter, setUserFilter] = React.useState('');
  const debouncedFilter = useDebounce(userFilter, 250);
  const [offset, setOffset] = React.useState(0);

  React.useEffect(() => {
    setOffset(0);
  }, [debouncedFilter]);

  const query = useQuery({
    queryKey: ['admin', 'generations', debouncedFilter, offset],
    queryFn: () =>
      adminApi.listGenerations({
        userId: debouncedFilter.trim() || undefined,
        limit: pageSize,
        offset,
      }),
  });

  return {
    query,
    userFilter,
    setUserFilter,
    offset,
    setOffset,
    pageSize,
  };
}
