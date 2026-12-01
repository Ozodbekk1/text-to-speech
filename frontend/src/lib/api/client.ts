import { ApiError, extractRateLimit, normalizeErrorMessage } from './api.errors';
import type { RateLimitInfo } from './api.types';

export interface ApiResponseMeta {
  rateLimit: RateLimitInfo;
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=')[1] ?? '') : null;
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
): Promise<{ data: T; meta: ApiResponseMeta }> {
  const method = (options.method ?? 'GET').toUpperCase();
  const headers = new Headers(options.headers);

  if (
    !headers.has('Content-Type') &&
    options.body &&
    typeof options.body === 'string'
  ) {
    headers.set('Content-Type', 'application/json');
  }

  if (method !== 'GET' && method !== 'HEAD') {
    const csrf = readCookie('vf_csrf');
    if (csrf) {
      headers.set('X-CSRF-Token', csrf);
    }
  }

  const res = await fetch(url, {
    ...options,
    method,
    headers,
    credentials: 'same-origin',
  });

  const rateLimit = extractRateLimit(res.headers);
  const text = await res.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }

  if (!res.ok) {
    const message = normalizeErrorMessage(res.status, parsed);
    throw new ApiError(message, res.status, {
      details:
        parsed && typeof parsed === 'object'
          ? (parsed as Record<string, unknown>)
          : undefined,
      rateLimit,
    });
  }

  return { data: parsed as T, meta: { rateLimit } };
}

export function resolveAudioProxyUrl(audioUrl: string): string {
  if (!audioUrl) return '';
  if (audioUrl.startsWith('http://') || audioUrl.startsWith('https://')) {
    return audioUrl;
  }
  if (audioUrl.startsWith('/api/proxy/') || audioUrl.startsWith('/samples/')) {
    return audioUrl;
  }
  const clean = audioUrl.startsWith('/') ? audioUrl.slice(1) : audioUrl;
  return `/api/proxy/${clean}`;
}
