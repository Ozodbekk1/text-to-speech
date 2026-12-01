import { NextResponse } from 'next/server';
import { getBackendBaseUrl } from '@/lib/auth/server-session';

export async function GET() {
  try {
    const res = await fetch(`${getBackendBaseUrl()}/auth/google/status`, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) {
      return NextResponse.json({ enabled: false });
    }
    const data = (await res.json().catch(() => null)) as {
      enabled?: boolean;
    } | null;
    return NextResponse.json({ enabled: Boolean(data?.enabled) });
  } catch {
    return NextResponse.json({ enabled: false });
  }
}
