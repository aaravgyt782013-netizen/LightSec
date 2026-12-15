import { NextResponse, type NextRequest } from 'next/server';
import { AUTH_COOKIE, authEnabled, verifySessionToken } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const locked = authEnabled();
  const authed = !locked || verifySessionToken(req.cookies.get(AUTH_COOKIE)?.value);
  return NextResponse.json({ ok: true, locked, authed }, { headers: { 'Cache-Control': 'no-store' } });
}
