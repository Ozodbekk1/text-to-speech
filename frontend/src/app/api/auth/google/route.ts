import { createHash, randomBytes } from 'crypto';
import { NextResponse } from 'next/server';
import {
  getBackendBaseUrl,
  GOOGLE_OAUTH_COOKIE,
} from '@/lib/auth/server-session';
import { getSafeRedirectPath } from '@/lib/utils/format';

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

export async function GET(request: Request) {
  const reqUrl = new URL(request.url);
  const origin = resolveOrigin(request);
  const source = reqUrl.searchParams.get('source') === 'register' ? 'register' : 'login';
  const redirect = getSafeRedirectPath(
    reqUrl.searchParams.get('redirect'),
    '/dashboard',
  );

  const state = randomBytes(32).toString('hex');
  const codeVerifier = randomBytes(32).toString('base64url');
  const codeChallenge = createHash('sha256')
    .update(codeVerifier)
    .digest('base64url');
  const redirectUri = `${origin}/api/auth/google/callback`;

  try {
    const backendUrl = new URL(`${getBackendBaseUrl()}/auth/google/url`);
    backendUrl.searchParams.set('state', state);
    backendUrl.searchParams.set('codeChallenge', codeChallenge);
    backendUrl.searchParams.set('redirectUri', redirectUri);

    const backendRes = await fetch(backendUrl.toString(), {
      method: 'GET',
      cache: 'no-store',
    });

    const data = (await backendRes.json().catch(() => null)) as {
      url?: string;
      message?: string;
    } | null;

    if (!backendRes.ok || !data?.url) {
      const errorCode =
        backendRes.status === 503
          ? 'google_not_configured'
          : 'google_auth_failed';
      return NextResponse.redirect(
        new URL(`/${source}?error=${errorCode}`, origin),
      );
    }

    const isProd = process.env.NODE_ENV === 'production';
    const cookiePayload = Buffer.from(
      JSON.stringify({ state, codeVerifier, redirect, source }),
      'utf8',
    ).toString('base64url');

    const res = NextResponse.redirect(data.url);
    res.cookies.set(GOOGLE_OAUTH_COOKIE, cookiePayload, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/api/auth/google',
      maxAge: 60 * 10, // 10 minutes
    });
    return res;
  } catch {
    return NextResponse.redirect(
      new URL(`/${source}?error=google_auth_failed`, origin),
    );
  }
}
