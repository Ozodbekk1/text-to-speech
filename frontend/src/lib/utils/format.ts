export function formatUsd(amountUsd: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amountUsd);
}

export function formatCents(cents: number): string {
  return formatUsd(cents / 100);
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(n);
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function getSafeRedirectPath(raw: string | null | undefined, fallback = '/dashboard'): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  // Only allow same-origin relative paths starting with a single "/"
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback;
  }
  return trimmed;
}

export function getSwaggerUrl(): string {
  const base = (
    process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'
  ).replace(/\/+$/, '');
  return `${base}/docs`;
}

export const MODEL_LABELS = {
  kokoro: 'Voiceone Flash',
  omnivoice: 'Voiceone 2.3',
} as const;

export function formatEngineLabel(engine: string): string {
  const key = engine.trim().toLowerCase();
  if (key === 'kokoro') return MODEL_LABELS.kokoro;
  if (key === 'omnivoice') return MODEL_LABELS.omnivoice;
  return engine;
}

export function formatEngineList(
  engines: string[],
  separator = ' · ',
): string {
  return engines.map(formatEngineLabel).join(separator);
}

export function maskModelLabels(text: string): string {
  return text
    .replace(/\bKokoro\s+ONNX\b/gi, MODEL_LABELS.kokoro)
    .replace(/\bKokoro\b/gi, MODEL_LABELS.kokoro)
    .replace(/\bOmni\s*Voice\b/gi, MODEL_LABELS.omnivoice);
}

export interface TokenCostEstimate {
  tokens: number;
  multiplier: number;
  minTokens: number;
}

export function estimateTokenCost(params: {
  charCount: number;
  engine: 'omnivoice' | 'kokoro';
  isCloning?: boolean;
  isPreview?: boolean;
}): TokenCostEstimate {
  const chars = Math.max(0, Math.floor(params.charCount));
  if (chars === 0) {
    if (params.isCloning) return { tokens: 0, multiplier: 8, minTokens: 200 };
    if (params.isPreview && params.engine === 'kokoro') {
      return { tokens: 0, multiplier: 2, minTokens: 60 };
    }
    if (params.engine === 'kokoro') {
      return { tokens: 0, multiplier: 3, minTokens: 75 };
    }
    return { tokens: 0, multiplier: 5, minTokens: 125 };
  }

  if (params.isCloning) {
    return {
      tokens: Math.max(200, chars * 8),
      multiplier: 8,
      minTokens: 200,
    };
  }
  if (params.isPreview && params.engine === 'kokoro' && chars <= 120) {
    return {
      tokens: Math.max(60, chars * 2),
      multiplier: 2,
      minTokens: 60,
    };
  }
  if (params.engine === 'kokoro') {
    return {
      tokens: Math.max(75, chars * 3),
      multiplier: 3,
      minTokens: 75,
    };
  }
  return {
    tokens: Math.max(125, chars * 5),
    multiplier: 5,
    minTokens: 125,
  };
}
