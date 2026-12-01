'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { billingApi } from '@/lib/api/billing.api';
import { ApiError } from '@/lib/api/api.errors';
import type { Plan, PlanId, PlanSwitchMode } from '@/lib/api/api.types';
import { useAuth } from '@/providers/app-providers';

export function usePlans() {
  return useQuery({
    queryKey: ['pricing', 'plans'],
    queryFn: billingApi.getPlans,
  });
}

export function useBillingUsage() {
  return useQuery({
    queryKey: ['billing', 'usage'],
    queryFn: billingApi.getUsage,
  });
}

export function useBillingTransactions(limit = 50) {
  return useQuery({
    queryKey: ['billing', 'transactions', limit],
    queryFn: () => billingApi.getTransactions(limit),
  });
}

export function usePlanEstimate(planId: PlanId | null, mode: PlanSwitchMode) {
  return useQuery({
    queryKey: ['billing', 'estimate', planId, mode],
    queryFn: () => billingApi.estimatePlanChange(planId!, mode),
    enabled: Boolean(planId),
  });
}

export function useBillingActions() {
  const queryClient = useQueryClient();
  const { refreshSession } = useAuth();

  const invalidateBilling = React.useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['billing', 'usage'] }),
      queryClient.invalidateQueries({ queryKey: ['billing', 'transactions'] }),
      queryClient.invalidateQueries({ queryKey: ['billing', 'estimate'] }),
      refreshSession(),
    ]);
  }, [queryClient, refreshSession]);

  const subscribeMutation = useMutation({
    mutationFn: (vars: { plan: Plan; mode?: PlanSwitchMode }) =>
      billingApi.subscribe(vars.plan.id, vars.mode),
    onSuccess: async (res) => {
      await invalidateBilling();
      toast.success(res.message);
    },
    onError: (err) => {
      toast.error('Plan switch failed', {
        description: err instanceof ApiError ? err.message : 'Unable to switch plan.',
      });
    },
  });

  const cancelPendingMutation = useMutation({
    mutationFn: () => billingApi.cancelPendingPlan(),
    onSuccess: async (res) => {
      await invalidateBilling();
      toast.success(res.message);
    },
    onError: (err) => {
      toast.error('Unable to cancel scheduled switch', {
        description: err instanceof ApiError ? err.message : 'Request failed.',
      });
    },
  });

  return { subscribeMutation, cancelPendingMutation };
}
