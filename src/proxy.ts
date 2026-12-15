import { NextResponse, type NextRequest } from 'next/server';
import { AUTH_COOKIE, authEnabled, verifySessionToken } from '@/lib/auth';

/**
 * Next.js 16 proxy (formerly middleware).
 *
 * Only does one job: when LIGHTSEC_DASHBOARD_PASSWORD is configured, it keeps
 * the dashboard and its management APIs behind a session cookie. Everything
 * else — the landing page, the honeypot pages (/r/*) and the public ingest
 * endpoint — is untouched.
 */

const PUBLIC_PREFIXES = ['/app/login', '/api/auth/', '/api/ingest'];

function isPublic(pathname: string): boolean {
  return PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(p));
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (!authEnabled() || isPublic(pathname)) {
    return NextResponse.next();
  }

  const token = request.cookies.get(AUTH_COOKIE)?.value;
  if (verifySessionToken(token)) {
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ ok: false, error: 'Dashboard lock is enabled — sign in first.' }, { status: 401 });
  }

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = '/app/login';
  loginUrl.search = '';
  const next = `${pathname}${search}`;
  if (next && next !== '/app') loginUrl.searchParams.set('next', next);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ['/app/:path*', '/api/:path*'],
};
