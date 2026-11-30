export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: 'user' | 'admin';
  balance_cents: number;
  is_active: number;
  plan_id: string;
  period_start: string;
  chars_used: number;
  requests_used: number;
  created_at: string;
}

export interface PlanInfo {
  id: string;
  name: string;
  description: string;
  priceMonthlyUsd?: number;
  priceMonthlyCents?: number;
  price_monthly_cents?: number;
  monthlyCharLimit?: number;
  monthly_char_limit?: number;
  rpmLimit?: number;
  rpm_limit?: number;
  maxCharsPerRequest?: number;
  max_chars_per_request?: number;
  maxApiKeys?: number;
  max_api_keys?: number;
  features: string[];
}

export interface VoiceItem {
  id: string;
  name: string;
  accent: string;
  languageCode: string;
  gender: string;
}

export interface LanguageItem {
  code: string;
  name: string;
  sampleText: string;
}

export interface TtsHistoryItem {
  id: string;
  textPreview: string;
  charCount: number;
  voice: string;
  language: string;
  speed: number;
  filename: string;
  sampleRate: number;
  audioUrl: string;
  createdAt: string;
}

export interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  active: boolean;
  createdAt: string;
}

export class ApiError extends Error {
  status: number;
  data: any;
  constructor(message: string, status: number, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit & { token?: string | null } = {},
): Promise<T> {
  const { token, headers, ...rest } = options;
  const finalHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(headers as Record<string, string>),
  };
  if (token) {
    finalHeaders.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: finalHeaders,
  });

  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    const msg =
      (Array.isArray(data?.message) ? data.message.join(', ') : data?.message) ||
      data?.error ||
      `Request failed (${res.status})`;
    throw new ApiError(msg, res.status, data);
  }

  return data as T;
}

export function audioDownloadUrl(audioUrl: string): string {
  if (audioUrl.startsWith('http')) return audioUrl;
  return `${API_URL}${audioUrl}`;
}
