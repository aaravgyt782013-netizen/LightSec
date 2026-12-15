import { NextResponse, type NextRequest } from 'next/server';
import { recordAudit } from '@/lib/audit';
import { AUTH_COOKIE, AUTH_TTL, authEnabled, createSessionToken, verifyMagicLinkToken } from '@/lib/auth';
import { checkRate } from '@/lib/ratelimit';
import { clientIp } from '@/lib/security';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };

/**
 * One-time sign-in link (magic link).
 *
 *     /api/auth/magic?exp=<ms>&t=<token>
 *
 * The token is an HMAC over the expiry minute derived from the server's own
 * environment (LIGHTSEC_SETUP_KEY → session secret → built-in default), so it
 * NEVER depends on the password value. Even if a password is unreadable or
 * mistyped in the host's env settings, this link always unlocks the dashboard
 * — it is generated from the Settings page on a machine that has the env.
 */
function badLink(req: NextRequest): NextResponse {
  const url = new URL('/app/login', req.nextUrl.origin);
  url.searchParams.set('error', 'link');
  const res = NextResponse.redirect(url, { status: 303 });
  res.headers.set('Cache-Control', 'no-store');
  return res;
}

export async function GET(req: NextRequest) {
  const ip = clientIp(req.headers);
  if (!checkRate(`magic:${ip}`, 20, 60_000).ok) {
    return badLink(req);
  }
  const exp = req.nextUrl.searchParams.get('exp');
  const t = req.nextUrl.searchParams.get('t');

  if (!verifyMagicLinkToken(exp, t)) {
    try {
      const store = await getStore();
      await recordAudit(store, { action: 'login.failed', ip, detail: 'Invalid or expired magic link' });
    } catch {
      // ignore
    }
    return badLink(req);
  }

  const token = createSessionToken();
  try {
    const store = await getStore();
    await recordAudit(store, { action: 'login.success', ip, detail: 'Magic link' });
  } catch {
    // ignore
  }

  const res = NextResponse.redirect(new URL(authEnabled() ? '/app?welcome=1' : '/app', req.nextUrl.origin), { status: 303 });
  res.cookies.set(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: Math.floor(AUTH_TTL.sessionMs / 1000),
  });
  res.headers.set('Cache-Control', 'no-store');
  return res;
}

export async function POST(req: NextRequest) {
  return GET(req);
}
