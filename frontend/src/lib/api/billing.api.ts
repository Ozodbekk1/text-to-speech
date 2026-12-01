import { apiRequest } from './client';
import { normalizePlan } from './normalizers';
import type {
  BillingUsage,
  Plan,
  PlanChangeEstimate,
  PlanId,
  PlanSwitchMode,
  SubscribeResponse,
  WalletTransaction,
} from './api.types';

export const billingApi = {
  async getPlans(): Promise<Plan[]> {
    const { data } = await apiRequest<{ plans: Record<string, unknown>[] }>(
      '/api/proxy/pricing/plans',
    );
    return (data.plans ?? []).map(normalizePlan);
  },

  async getUsage(): Promise<BillingUsage> {
    const { data } = await apiRequest<BillingUsage>(
      '/api/proxy/billing/usage',
    );
    return data;
  },

  async estimatePlanChange(
    planId: PlanId,
    mode?: PlanSwitchMode,
  ): Promise<PlanChangeEstimate> {
    const params = new URLSearchParams({ planId });
    if (mode) params.set('mode', mode);
    const { data } = await apiRequest<PlanChangeEstimate>(
      `/api/proxy/billing/estimate?${params.toString()}`,
    );
    return data;
  },

  async getTransactions(limit = 50): Promise<WalletTransaction[]> {
    const { data } = await apiRequest<{ transactions: WalletTransaction[] }>(
      `/api/proxy/billing/transactions?limit=${encodeURIComponent(String(limit))}`,
    );
    return data.transactions ?? [];
  },

  async subscribe(
    planId: PlanId,
    mode?: PlanSwitchMode,
  ): Promise<SubscribeResponse> {
    const { data } = await apiRequest<SubscribeResponse>(
      '/api/proxy/billing/subscribe',
      {
        method: 'POST',
        body: JSON.stringify(mode ? { planId, mode } : { planId }),
      },
    );
    return data;
  },

  async cancelPendingPlan(): Promise<{ message: string; usage: BillingUsage }> {
    const { data } = await apiRequest<{ message: string; usage: BillingUsage }>(
      '/api/proxy/billing/pending-plan',
      {
        method: 'DELETE',
      },
    );
    return data;
  },
};
