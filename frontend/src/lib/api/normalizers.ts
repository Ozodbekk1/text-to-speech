import type {
  ApiKey,
  Plan,
  PlanId,
  User,
  UserRole,
} from './api.types';

export function normalizeUser(raw: Record<string, unknown>): User {
  const balanceCents = Number(raw.balanceCents ?? raw.balance_cents ?? 0);
  const isActiveRaw = raw.isActive ?? raw.is_active ?? 1;
  return {
    id: String(raw.id ?? ''),
    email: String(raw.email ?? ''),
    name: String(raw.name ?? ''),
    authProvider:
      raw.authProvider === 'google' || raw.auth_provider === 'google'
        ? 'google'
        : 'local',
    hasPassword:
      typeof raw.hasPassword === 'boolean'
        ? raw.hasPassword
        : typeof raw.has_password === 'boolean'
          ? raw.has_password
          : raw.authProvider !== 'google' && raw.auth_provider !== 'google',
    avatarUrl:
      typeof raw.avatarUrl === 'string'
        ? raw.avatarUrl
        : typeof raw.avatar_url === 'string'
          ? raw.avatar_url
          : null,
    role: (raw.role === 'admin' ? 'admin' : 'user') as UserRole,
    balanceCents,
    balanceUsd: Number((balanceCents / 100).toFixed(2)),
    isActive: Boolean(isActiveRaw),
    planId: String(raw.planId ?? raw.plan_id ?? 'free') as PlanId,
    periodStart: String(raw.periodStart ?? raw.period_start ?? ''),
    charsUsed: Number(raw.charsUsed ?? raw.chars_used ?? 0),
    requestsUsed: Number(raw.requestsUsed ?? raw.requests_used ?? 0),
    createdAt: String(raw.createdAt ?? raw.created_at ?? ''),
  };
}

export function normalizePlan(raw: Record<string, unknown>): Plan {
  const priceMonthlyCents = Number(
    raw.priceMonthlyCents ?? raw.price_monthly_cents ?? 0,
  );
  let features: string[] = [];
  if (Array.isArray(raw.features)) {
    features = raw.features.map(String);
  } else if (typeof raw.features_json === 'string') {
    try {
      const parsed = JSON.parse(raw.features_json);
      if (Array.isArray(parsed)) features = parsed.map(String);
    } catch {
      features = [];
    }
  }

  const id = String(raw.id ?? 'free') as PlanId;
  const fallbackSpeed =
    id === 'business'
      ? {
          speedTier: 'turbo' as const,
          speedLabel: '3x Ultra Turbo',
          queuePriority: 'Dedicated Turbo Queue',
        }
      : id === 'pro'
        ? {
            speedTier: 'fast' as const,
            speedLabel: '2x Priority Fast',
            queuePriority: 'Priority Queue',
          }
        : {
            speedTier: 'standard' as const,
            speedLabel: 'Standard Speed',
            queuePriority: 'Standard Queue',
          };

  return {
    id,
    name: String(raw.name ?? ''),
    description: String(raw.description ?? ''),
    priceMonthlyCents,
    priceMonthlyUsd: Number(
      raw.priceMonthlyUsd ?? Number((priceMonthlyCents / 100).toFixed(2)),
    ),
    monthlyCharLimit: Number(
      raw.monthlyCharLimit ?? raw.monthly_char_limit ?? 0,
    ),
    rpmLimit: Number(raw.rpmLimit ?? raw.rpm_limit ?? 0),
    maxCharsPerRequest: Number(
      raw.maxCharsPerRequest ?? raw.max_chars_per_request ?? 0,
    ),
    maxApiKeys: Number(raw.maxApiKeys ?? raw.max_api_keys ?? 0),
    features,
    speedTier:
      (raw.speedTier as Plan['speedTier']) ?? fallbackSpeed.speedTier,
    speedLabel: String(raw.speedLabel ?? fallbackSpeed.speedLabel),
    queuePriority: String(raw.queuePriority ?? fallbackSpeed.queuePriority),
  };
}

export function normalizeApiKey(raw: Record<string, unknown>): ApiKey {
  const revokedAt = (raw.revokedAt ?? raw.revoked_at ?? null) as string | null;
  return {
    id: String(raw.id ?? ''),
    name: String(raw.name ?? ''),
    keyPrefix: String(raw.keyPrefix ?? raw.key_prefix ?? ''),
    lastUsedAt: (raw.lastUsedAt ?? raw.last_used_at ?? null) as string | null,
    revokedAt,
    active:
      typeof raw.active === 'boolean' ? raw.active : revokedAt === null,
    createdAt: String(raw.createdAt ?? raw.created_at ?? ''),
  };
}
