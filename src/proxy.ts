import { NextResponse, type NextRequest } from 'next/server';
import { AUTH_COOKIE, authEnabled, verifySession } from '@/lib/auth';
import { hardenApiResponse } from '@/lib/security';
import { currentRevocationFloor } from '@/lib/session-server';

/**
 * Next.js 16 proxy (formerly middleware).
 *
 * Three jobs:
 *  1. When the dashboard lock is configured, keep /app and the management APIs
 *     behind a signed, expiring session cookie (with server-side revocation).
 *  2. Let the public endpoints through: /app/login, /api/auth/*, /api/ingest and
 *     the canary endpoints (/c/*, /api/canary).
 *  3. Attach hardening headers (CSP, nosniff, HSTS, no-store) to every /api response.
 */

const PUBLIC_PREFIXES = [
  '/app/login',
  '/api/auth/',
  '/api/ingest',
  '/api/canary',
  '/c/',
];

function isPublic(pathname: string): boolean {
  return PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(p));
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const pass = (res: NextResponse) => {
    if (pathname.startsWith('/api/')) hardenApiResponse(res, pathname);
    return res;
  };

  if (!authEnabled() || isPublic(pathname)) {
    return pass(NextResponse.next());
  }

  const token = request.cookies.get(AUTH_COOKIE)?.value;
  const session = verifySession(token);
  let authed = session !== null;

  if (authed && session) {
    // Server-side revocation floor: "lock everywhere" bumps this timestamp, and
    // every session minted before it stops working immediately.
    try {
      const floor = await currentRevocationFloor();
      if (floor > 0 && session.issuedAt < floor) authed = false;
    } catch {
      // If storage is unreachable, fall back to the cryptographic check only.
    }
  }

  if (authed) return pass(NextResponse.next());

  if (pathname.startsWith('/api/')) {
    const res = NextResponse.json(
      { ok: false, error: 'Dashboard lock is enabled — sign in first.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } },
    );
    hardenApiResponse(res, pathname);
    return res;
  }

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = '/app/login';
  loginUrl.search = '';
  const next = `${pathname}${search}`;
  if (next && next !== '/app') loginUrl.searchParams.set('next', next);
  const res = NextResponse.redirect(loginUrl);
  res.headers.set('Cache-Control', 'no-store');
  return res;
}

export const config = {
  matcher: ['/app/:path*', '/api/:path*', '/c/:path*'],
};
