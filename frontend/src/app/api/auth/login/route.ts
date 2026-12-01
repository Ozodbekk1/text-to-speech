import { NextResponse } from 'next/server';
import {
  attachSessionCookies,
  getBackendBaseUrl,
} from '@/lib/auth/server-session';
import { normalizePlan, normalizeUser } from '@/lib/api/normalizers';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const backendRes = await fetch(`${getBackendBaseUrl()}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: body?.email,
        password: body?.password,
      }),
      cache: 'no-store',
    });

    const data = await backendRes.json().catch(() => null);
    if (!backendRes.ok) {
      return NextResponse.json(data ?? { message: 'Login failed' }, {
        status: backendRes.status,
      });
    }

    const res = NextResponse.json({
      user: normalizeUser(data.user ?? {}),
      plan: normalizePlan(data.plan ?? {}),
    });

    return attachSessionCookies(res, String(data.accessToken));
  } catch {
    return NextResponse.json(
      { message: 'Unable to reach authentication server.' },
      { status: 502 },
    );
  }
}
