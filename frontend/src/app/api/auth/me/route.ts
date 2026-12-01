import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  clearSessionCookies,
  CSRF_COOKIE,
  ensureCsrfCookie,
  getBackendBaseUrl,
  getSessionToken,
} from '@/lib/auth/server-session';
import { normalizePlan, normalizeUser } from '@/lib/api/normalizers';

export async function GET() {
  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json({ message: 'Not authenticated' }, { status: 401 });
  }

  try {
    const backendRes = await fetch(`${getBackendBaseUrl()}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });

    const data = await backendRes.json().catch(() => null);
    if (!backendRes.ok) {
      const errRes = NextResponse.json(
        data ?? { message: 'Session expired' },
        { status: backendRes.status },
      );
      if (backendRes.status === 401) {
        return clearSessionCookies(errRes);
      }
      return errRes;
    }

    const store = await cookies();
    const res = NextResponse.json({
      user: normalizeUser(data.user ?? {}),
      plan: normalizePlan(data.plan ?? {}),
    });
    return ensureCsrfCookie(res, store.get(CSRF_COOKIE)?.value);
  } catch {
    return NextResponse.json(
      { message: 'Unable to reach authentication server.' },
      { status: 502 },
    );
  }
}
