import type { RateLimitInfo } from './api.types';

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: Record<string, unknown>;
  readonly rateLimit?: RateLimitInfo;

  constructor(
    message: string,
    status: number,
    options?: {
      code?: string;
      details?: Record<string, unknown>;
      rateLimit?: RateLimitInfo;
    },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = options?.code;
    this.details = options?.details;
    this.rateLimit = options?.rateLimit;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isPaymentRequired(): boolean {
    return this.status === 402;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isConflict(): boolean {
    return this.status === 409;
  }

  get isRateLimited(): boolean {
    return this.status === 429;
  }
}

export function extractRateLimit(headers: Headers): RateLimitInfo {
  const parseNum = (value: string | null): number | null => {
    if (!value) return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  };
  return {
    limit: parseNum(headers.get('X-RateLimit-Limit')),
    remaining: parseNum(headers.get('X-RateLimit-Remaining')),
    resetEpochSec: parseNum(headers.get('X-RateLimit-Reset')),
    retryAfterSec: parseNum(headers.get('Retry-After')),
  };
}

export function normalizeErrorMessage(
  status: number,
  payload: unknown,
): string {
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (Array.isArray(record.message)) {
      const joined = record.message
        .filter((item): item is string => typeof item === 'string')
        .join('. ');
      if (joined) return joined;
    }
    if (typeof record.message === 'string' && record.message.trim()) {
      return record.message.trim();
    }
    if (typeof record.error === 'string' && record.error.trim()) {
      return record.error.trim();
    }
  }
  if (typeof payload === 'string' && payload.trim()) {
    return payload.trim();
  }

  switch (status) {
    case 400:
      return 'Invalid request. Please check your inputs and try again.';
    case 401:
      return 'Your session has expired or credentials are invalid. Please sign in again.';
    case 402:
      return 'Insufficient wallet balance or monthly character quota exceeded.';
    case 403:
      return 'You do not have permission to perform this action, or your account is suspended.';
    case 404:
      return 'The requested resource could not be found.';
    case 409:
      return 'This resource already exists.';
    case 429:
      return 'Rate limit exceeded. Please wait a moment before trying again.';
    default:
      return `Request failed with status ${status}.`;
  }
}
