import { NextResponse, type NextRequest } from 'next/server';
import { AUTH_COOKIE, authEnabled, authMethods, verifySession } from '@/lib/auth';
import { currentRevocationFloor } from '@/lib/session-server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const locked = authEnabled();
  let authed = !locked;
  let expiresAt: number | null = null;
  if (locked) {
    const info = verifySession(req.cookies.get(AUTH_COOKIE)?.value);
    if (info) {
      let revoked = false;
      try {
        const floor = await currentRevocationFloor();
        revoked = floor > 0 && info.issuedAt < floor;
      } catch {
        revoked = false;
      }
      authed = !revoked;
      expiresAt = info.expiresAt;
    }
  }
  return NextResponse.json(
    { ok: true, locked, authed, totp: authEnabled() ? authMethods().totp : false, expiresAt },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
