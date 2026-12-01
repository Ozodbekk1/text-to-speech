import { timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  attachSessionCookies,
  getBackendBaseUrl,
  GOOGLE_OAUTH_COOKIE,
} from '@/lib/auth/server-session';
import { getSafeRedirectPath } from '@/lib/utils/format';

interface OAuthStatePayload {
  state: string;
  codeVerifier: string;
  redirect: string;
  source: 'login' | 'register';
}

function resolveOrigin(request: Request): string {
  const forwardedProto = request.headers
    .get('x-forwarded-proto')
    ?.split(',')[0]
    ?.trim();
  const forwardedHost = request.headers
    .get('x-forwarded-host')
    ?.split(',')[0]
    ?.trim();
  if (forwardedProto && forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  return new URL(request.url).origin;
}

function clearOAuthCookie(response: NextResponse): NextResponse {
  const isProd = process.env.NODE_ENV === 'production';
  response.cookies.set(GOOGLE_OAUTH_COOKIE, '', {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/api/auth/google',
    maxAge: 0,
  });
  return response;
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export async function GET(request: Request) {
  const reqUrl = new URL(request.url);
  const origin = resolveOrigin(request);

  const store = await cookies();
  const rawCookie = store.get(GOOGLE_OAUTH_COOKIE)?.value;

  let saved: OAuthStatePayload | null = null;
  if (rawCookie) {
    try {
      const parsed = JSON.parse(
        Buffer.from(rawCookie, 'base64url').toString('utf8'),
      ) as Partial<OAuthStatePayload>;
      if (
        typeof parsed.state === 'string' &&
        typeof parsed.codeVerifier === 'string'
      ) {
        saved = {
          state: parsed.state,
          codeVerifier: parsed.codeVerifier,
          redirect: getSafeRedirectPath(parsed.redirect, '/dashboard'),
          source: parsed.source === 'register' ? 'register' : 'login',
        };
      }
    } catch {
      saved = null;
    }
  }

  const fallbackPage = saved?.source ?? 'login';
  const redirectWithError = (errorCode: string) =>
    clearOAuthCookie(
      NextResponse.redirect(
        new URL(`/${fallbackPage}?error=${errorCode}`, origin),
      ),
    );

  const oauthError = reqUrl.searchParams.get('error');
  if (oauthError) {
    return redirectWithError(
      oauthError === 'access_denied' ? 'google_cancelled' : 'google_auth_failed',
    );
  }

  const code = reqUrl.searchParams.get('code');
  const returnedState = reqUrl.searchParams.get('state');

  if (!saved || !code || !returnedState || !safeEqual(returnedState, saved.state)) {
    return redirectWithError('google_state_mismatch');
  }

  try {
    const redirectUri = `${origin}/api/auth/google/callback`;
    const backendRes = await fetch(
      `${getBackendBaseUrl()}/auth/google/callback`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          codeVerifier: saved.codeVerifier,
          redirectUri,
        }),
        cache: 'no-store',
      },
    );

    const data = (await backendRes.json().catch(() => null)) as {
      accessToken?: string;
      message?: string;
    } | null;

    if (!backendRes.ok || !data?.accessToken) {
      if (backendRes.status === 403) {
        return redirectWithError('account_suspended');
      }
      if (backendRes.status === 503) {
        return redirectWithError('google_not_configured');
      }
      return redirectWithError('google_auth_failed');
    }

    const res = NextResponse.redirect(new URL(saved.redirect, origin));
    clearOAuthCookie(res);
    return attachSessionCookies(res, String(data.accessToken));
  } catch {
    return redirectWithError('google_auth_failed');
  }
}
