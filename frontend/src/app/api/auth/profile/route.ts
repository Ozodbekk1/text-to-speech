import { NextResponse } from 'next/server';
import {
  clearSessionCookies,
  getBackendBaseUrl,
  getSessionToken,
  verifyCsrf,
} from '@/lib/auth/server-session';
import { normalizePlan, normalizeUser } from '@/lib/api/normalizers';

export async function PATCH(request: Request) {
  const csrfOk = await verifyCsrf(request);
  if (!csrfOk) {
    return NextResponse.json(
      { message: 'CSRF validation failed. Please refresh and try again.' },
      { status: 403 },
    );
  }

  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json({ message: 'Not authenticated' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: 'Invalid JSON body.' }, { status: 400 });
  }

  try {
    const backendRes = await fetch(`${getBackendBaseUrl()}/auth/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    });

    const data = await backendRes.json().catch(() => null);
    if (!backendRes.ok) {
      const errRes = NextResponse.json(
        data ?? { message: 'Unable to update profile.' },
        { status: backendRes.status },
      );
      if (backendRes.status === 401) return clearSessionCookies(errRes);
      return errRes;
    }

    return NextResponse.json({
      user: normalizeUser(data?.user ?? {}),
      plan: normalizePlan(data?.plan ?? {}),
    });
  } catch {
    return NextResponse.json(
      { message: 'Unable to reach authentication server.' },
      { status: 502 },
    );
  }
}
