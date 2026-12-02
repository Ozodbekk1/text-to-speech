import { NextResponse } from 'next/server';
import {
  clearSessionCookies,
  getBackendBaseUrl,
  getSessionToken,
  verifyCsrf,
} from '@/lib/auth/server-session';

const ALLOWED_ROOTS = new Set([
  'tts',
  'sfx',
  'v1',
  'pricing',
  'billing',
  'api-keys',
  'admin',
]);

const RATE_LIMIT_HEADERS = [
  'x-ratelimit-limit',
  'x-ratelimit-remaining',
  'x-ratelimit-reset',
  'retry-after',
];

function sanitizeJsonPayload(
  pathStr: string,
  method: string,
  data: unknown,
): unknown {
  if (!data || typeof data !== 'object') return data;
  const record = data as Record<string, unknown>;

  // Strip internal server paths before sending to the browser
  if (pathStr === 'tts/health' && 'audioDir' in record) {
    const rest = { ...record };
    delete rest.audioDir;
    return rest;
  }
  if (
    (pathStr === 'tts' ||
      pathStr === 'v1/tts' ||
      pathStr === 'sfx' ||
      pathStr === 'v1/sfx') &&
    method === 'POST' &&
    'filePath' in record
  ) {
    const rest = { ...record };
    delete rest.filePath;
    return rest;
  }

  return data;
}

async function handleProxy(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path: segments } = await context.params;
  if (!segments || segments.length === 0 || !ALLOWED_ROOTS.has(segments[0])) {
    return NextResponse.json({ message: 'Forbidden proxy path.' }, { status: 403 });
  }

  // Prevent path traversal
  if (segments.some((s) => s === '..' || s === '.')) {
    return NextResponse.json({ message: 'Invalid path.' }, { status: 400 });
  }

  const method = request.method.toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    const csrfOk = await verifyCsrf(request);
    if (!csrfOk) {
      return NextResponse.json(
        { message: 'CSRF validation failed. Please refresh and try again.' },
        { status: 403 },
      );
    }
  }

  const token = await getSessionToken();
  const pathStr = segments.map(encodeURIComponent).join('/');
  const url = new URL(request.url);
  const targetUrl = `${getBackendBaseUrl()}/${pathStr}${url.search}`;

  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  if (contentType) {
    headers.set('content-type', contentType);
  }
  if (token) {
    headers.set('authorization', `Bearer ${token}`);
  }

  let body: ArrayBuffer | undefined;
  if (method !== 'GET' && method !== 'HEAD') {
    body = await request.arrayBuffer();
  }

  try {
    const backendRes = await fetch(targetUrl, {
      method,
      headers,
      body: body && body.byteLength > 0 ? body : undefined,
      cache: 'no-store',
    });

    const respContentType = backendRes.headers.get('content-type') ?? '';

    // Stream binary audio directly
    if (respContentType.startsWith('audio/')) {
      const audioHeaders = new Headers();
      audioHeaders.set('content-type', respContentType);
      const disp = backendRes.headers.get('content-disposition');
      if (disp) audioHeaders.set('content-disposition', disp);
      audioHeaders.set('cache-control', 'private, max-age=3600');
      return new NextResponse(backendRes.body, {
        status: backendRes.status,
        headers: audioHeaders,
      });
    }

    const rawText = await backendRes.text();
    let parsed: unknown = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsed = rawText;
    }

    const sanitized = sanitizeJsonPayload(
      segments.join('/'),
      method,
      parsed,
    );

    const outHeaders = new Headers();
    for (const h of RATE_LIMIT_HEADERS) {
      const val = backendRes.headers.get(h);
      if (val) outHeaders.set(h, val);
    }

    // Cache static voice/language catalog responses briefly for snappier page loads
    const joinedPath = segments.join('/');
    if (
      method === 'GET' &&
      backendRes.ok &&
      (joinedPath === 'tts/voices' || joinedPath === 'tts/languages')
    ) {
      outHeaders.set(
        'cache-control',
        'public, max-age=60, stale-while-revalidate=300',
      );
    }

    const response = NextResponse.json(sanitized, {
      status: backendRes.status,
      headers: outHeaders,
    });

    if (backendRes.status === 401 && token) {
      return clearSessionCookies(response);
    }

    return response;
  } catch {
    return NextResponse.json(
      { message: 'Backend service is unavailable.' },
      { status: 502 },
    );
  }
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PATCH = handleProxy;
export const PUT = handleProxy;
export const DELETE = handleProxy;
