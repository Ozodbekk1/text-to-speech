import { apiRequest } from './client';
import { normalizeApiKey, normalizePlan } from './normalizers';
import type {
  AdminGenerationItem,
  AdminStats,
  AdminUserDetail,
  AdminUserSummary,
  Plan,
  PlanId,
  UserRole,
  WalletTransaction,
} from './api.types';

function toQuery(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') {
      sp.set(k, String(v));
    }
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export const adminApi = {
  async getStats(): Promise<AdminStats> {
    const { data } = await apiRequest<AdminStats>('/api/proxy/admin/stats');
    return data;
  },

  async listUsers(params: {
    search?: string;
    planId?: string;
    limit?: number;
    offset?: number;
  }): Promise<{
    total: number;
    limit: number;
    offset: number;
    users: AdminUserSummary[];
  }> {
    const { data } = await apiRequest<{
      total: number;
      limit: number;
      offset: number;
      users: AdminUserSummary[];
    }>(`/api/proxy/admin/users${toQuery(params)}`);
    return data;
  },

  async getUserDetails(userId: string): Promise<AdminUserDetail> {
    const { data } = await apiRequest<{
      user: AdminUserDetail['user'];
      apiKeys: Record<string, unknown>[];
      transactions: WalletTransaction[];
      generations: AdminGenerationItem[];
    }>(`/api/proxy/admin/users/${encodeURIComponent(userId)}`);

    return {
      user: data.user,
      apiKeys: (data.apiKeys ?? []).map(normalizeApiKey),
      transactions: data.transactions ?? [],
      generations: data.generations ?? [],
    };
  },

  async topUpUser(
    userId: string,
    payload: { amountUsd?: number; amountCents?: number; note?: string },
  ): Promise<{
    message: string;
    userId: string;
    balanceCents: number;
    balanceUsd: number;
    transaction: WalletTransaction;
  }> {
    const body: Record<string, unknown> = {};
    if (payload.amountCents !== undefined) {
      body.amountCents = payload.amountCents;
    } else if (payload.amountUsd !== undefined) {
      body.amountUsd = payload.amountUsd;
    }
    if (payload.note?.trim()) {
      body.note = payload.note.trim();
    }

    const { data } = await apiRequest<{
      message: string;
      userId: string;
      balanceCents: number;
      balanceUsd: number;
      transaction: WalletTransaction;
    }>(`/api/proxy/admin/users/${encodeURIComponent(userId)}/topup`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return data;
  },

  async debitUser(
    userId: string,
    payload: { amountUsd?: number; amountCents?: number; note?: string },
  ): Promise<{
    message: string;
    userId: string;
    balanceCents: number;
    balanceUsd: number;
    transactionId: string;
  }> {
    const body: Record<string, unknown> = {};
    if (payload.amountCents !== undefined) {
      body.amountCents = payload.amountCents;
    } else if (payload.amountUsd !== undefined) {
      body.amountUsd = payload.amountUsd;
    }
    if (payload.note?.trim()) {
      body.note = payload.note.trim();
    }

    const { data } = await apiRequest<{
      message: string;
      userId: string;
      balanceCents: number;
      balanceUsd: number;
      transactionId: string;
    }>(`/api/proxy/admin/users/${encodeURIComponent(userId)}/debit`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return data;
  },

  async updateUser(
    userId: string,
    payload: {
      planId?: PlanId;
      role?: UserRole;
      isActive?: boolean;
      resetUsage?: boolean;
    },
  ): Promise<AdminUserDetail> {
    const { data } = await apiRequest<{
      user: AdminUserDetail['user'];
      apiKeys: Record<string, unknown>[];
      transactions: WalletTransaction[];
      generations: AdminGenerationItem[];
    }>(`/api/proxy/admin/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });

    return {
      user: data.user,
      apiKeys: (data.apiKeys ?? []).map(normalizeApiKey),
      transactions: data.transactions ?? [],
      generations: data.generations ?? [],
    };
  },

  async listTransactions(params: {
    userId?: string;
    type?: string;
    limit?: number;
    offset?: number;
  }): Promise<{
    total: number;
    limit: number;
    offset: number;
    transactions: WalletTransaction[];
  }> {
    const { data } = await apiRequest<{
      total: number;
      limit: number;
      offset: number;
      transactions: WalletTransaction[];
    }>(`/api/proxy/admin/transactions${toQuery(params)}`);
    return data;
  },

  async listPlans(): Promise<Plan[]> {
    const { data } = await apiRequest<{ plans: Record<string, unknown>[] }>(
      '/api/proxy/admin/plans',
    );
    return (data.plans ?? []).map(normalizePlan);
  },

  async updatePlan(
    planId: string,
    payload: {
      priceMonthlyCents?: number;
      monthlyCharLimit?: number;
      rpmLimit?: number;
      maxCharsPerRequest?: number;
      maxApiKeys?: number;
      description?: string;
      features?: string[];
    },
  ): Promise<Plan> {
    const { data } = await apiRequest<Record<string, unknown>>(
      `/api/proxy/admin/plans/${encodeURIComponent(planId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    );
    return normalizePlan(data);
  },

  async listGenerations(params: {
    userId?: string;
    limit?: number;
    offset?: number;
  }): Promise<{
    total: number;
    limit: number;
    offset: number;
    generations: AdminGenerationItem[];
  }> {
    const { data } = await apiRequest<{
      total: number;
      limit: number;
      offset: number;
      generations: AdminGenerationItem[];
    }>(`/api/proxy/admin/generations${toQuery(params)}`);
    return data;
  },
};
