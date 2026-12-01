import { NextResponse } from 'next/server';
import { clearSessionCookies, verifyCsrf } from '@/lib/auth/server-session';

export async function POST(request: Request) {
  const valid = await verifyCsrf(request);
  if (!valid) {
    return NextResponse.json({ message: 'Invalid CSRF token.' }, { status: 403 });
  }
  const res = NextResponse.json({ ok: true });
  return clearSessionCookies(res);
}
