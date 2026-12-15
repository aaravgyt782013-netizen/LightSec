import { NextResponse, type NextRequest } from 'next/server';
import { guardMutation } from '@/lib/api-guard';
import { recordAudit } from '@/lib/audit';
import { AUTH_COOKIE } from '@/lib/auth';
import { clientIp } from '@/lib/security';
import { invalidateRevocationCache, setRevocationFloor } from '@/lib/session-server';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * "Sign out everywhere / lock all sessions".
 *
 * Bumps the server-side revocation floor to now — every session cookie minted
 * before this moment (on any device/browser) stops working immediately — then
 * clears the caller's cookie too.
 */
export async function POST(req: NextRequest) {
  const blocked = await guardMutation(req, { rateKey: 'revoke', limit: 10, windowMs: 60_000 });
  if (blocked) return blocked;

  const now = Date.now();
  await setRevocationFloor(now);
  invalidateRevocationCache();
  try {
    const store = await getStore();
    await recordAudit(store, { action: 'sessions.revoked', ip: clientIp(req.headers), detail: 'All dashboard sessions invalidated' });
  } catch {
    // ignore
  }

  const res = NextResponse.json({ ok: true, revokedAt: now }, { headers: NO_STORE });
  res.cookies.set(AUTH_COOKIE, '', { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 0 });
  return res;
}
