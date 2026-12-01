import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { randomBytes } from 'crypto';

export const SESSION_COOKIE = 'vf_session';
export const CSRF_COOKIE = 'vf_csrf';
export const GOOGLE_OAUTH_COOKIE = 'vf_google_oauth';
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export function getBackendBaseUrl(): string {
  return (
    process.env.BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    'http://localhost:3000'
  ).replace(/\/+$/, '');
}

export async function getSessionToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value ?? null;
}

export function attachSessionCookies(
  response: NextResponse,
  accessToken: string,
): NextResponse {
  const isProd = process.env.NODE_ENV === 'production';
  const csrfToken = randomBytes(24).toString('hex');

  response.cookies.set(SESSION_COOKIE, accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });

  response.cookies.set(CSRF_COOKIE, csrfToken, {
    httpOnly: false,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });

  return response;
}

export function ensureCsrfCookie(
  response: NextResponse,
  existingCsrf?: string | null,
): NextResponse {
  if (existingCsrf) return response;
  const isProd = process.env.NODE_ENV === 'production';
  response.cookies.set(CSRF_COOKIE, randomBytes(24).toString('hex'), {
    httpOnly: false,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
  return response;
}

export function clearSessionCookies(response: NextResponse): NextResponse {
  const isProd = process.env.NODE_ENV === 'production';
  response.cookies.set(SESSION_COOKIE, '', {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}

export async function verifyCsrf(request: Request): Promise<boolean> {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }

  // Same-origin check when Origin header is present
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        return false;
      }
    } catch {
      return false;
    }
  }

  const store = await cookies();
  const cookieCsrf = store.get(CSRF_COOKIE)?.value;
  const headerCsrf = request.headers.get('x-csrf-token');

  // If the user has an active session cookie, strictly require matching double-submit CSRF token
  const hasSession = Boolean(store.get(SESSION_COOKIE)?.value);
  if (hasSession) {
    return Boolean(cookieCsrf && headerCsrf && cookieCsrf === headerCsrf);
  }

  return true;
}
