import { NextResponse, type NextRequest } from 'next/server';
import { recordAudit } from '@/lib/audit';
import {
  AUTH_COOKIE,
  AUTH_TTL,
  authEnabled,
  authMethods,
  checkPassword,
  createSessionToken,
  verifySession,
  verifyTotp,
} from '@/lib/auth';
import { checkRate, clearLoginFailures, loginLockout, recordLoginFailure } from '@/lib/ratelimit';
import { clientIp } from '@/lib/security';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };

function safeNext(raw: string | null | undefined): string {
  if (!raw) return '/app';
  try {
    if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return '/app';
    return raw.startsWith('/app') ? raw : '/app';
  } catch {
    return '/app';
  }
}

function cookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeSeconds,
  };
}

/**
 * Dashboard sign-in.
 *
 * Accepts BOTH a JSON body ({ password, totp? }) and a plain HTML form POST
 * (application/x-www-form-urlencoded / multipart) so the login page works even
 * with JavaScript disabled or when hydration fails. Form posts are answered
 * with a 303 redirect; JSON posts with JSON.
 */
export async function POST(req: NextRequest) {
  const ip = clientIp(req.headers);
  const contentType = (req.headers.get('content-type') || '').toLowerCase();
  const isForm = contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data');

  const redirectBack = (params: Record<string, string>) => {
    const url = new URL('/app/login', req.nextUrl.origin);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    const res = NextResponse.redirect(url, { status: 303 });
    res.headers.set('Cache-Control', 'no-store');
    return res;
  };

  if (!authEnabled()) {
    if (isForm) return NextResponse.redirect(new URL('/app', req.nextUrl.origin), { status: 303 });
    return NextResponse.json({ ok: true, locked: false, redirect: '/app' }, { headers: NO_STORE });
  }

  // Extract fields from JSON or form
  let password = '';
  let totp = '';
  let next = '/app';
  if (isForm) {
    try {
      const form = await req.formData();
      password = String(form.get('password') ?? '');
      totp = String(form.get('totp') ?? '');
      next = safeNext(String(form.get('next') ?? ''));
    } catch {
      return redirectBack({ error: 'invalid' });
    }
  } else {
    try {
      const body = (await req.json()) as { password?: string; totp?: string; next?: string };
      password = typeof body.password === 'string' ? body.password : '';
      totp = typeof body.totp === 'string' ? body.totp : '';
      next = safeNext(body.next);
    } catch {
      return NextResponse.json({ ok: false, error: 'Invalid request' }, { status: 400, headers: NO_STORE });
    }
  }

  const fail = async (error: string, status: number, extra?: Record<string, unknown>, auditAction: 'login.failed' | 'login.locked' | 'auth.totp_failed' = 'login.failed', detail?: string) => {
    try {
      const store = await getStore();
      await recordAudit(store, { action: auditAction, ip, detail: detail ?? error });
    } catch {
      // ignore
    }
    if (isForm) return redirectBack({ error: status === 429 ? 'locked' : status === 401 && auditAction === 'auth.totp_failed' ? 'totp' : 'invalid', next });
    return NextResponse.json({ ok: false, error, ...extra }, { status, headers: NO_STORE });
  };

  // 1) Progressive lockout per IP
  const lock = loginLockout(`login:${ip}`);
  if (lock.locked) {
    return fail(`Too many failed attempts — try again in ${Math.ceil(lock.retryAfter / 60)} min.`, 429, { retryAfter: lock.retryAfter }, 'login.locked', `Lockout active (${lock.failures} failures)`);
  }

  // 2) Coarse rate limit (10 attempts / minute / IP)
  const rate = checkRate(`login:${ip}`, 10, 60_000);
  if (!rate.ok) {
    return fail('Too many attempts — wait a minute.', 429, { retryAfter: rate.retryAfter }, 'login.locked', 'Rate limit hit');
  }

  // 3) Password
  if (!password || !checkPassword(password)) {
    const state = recordLoginFailure(`login:${ip}`);
    await new Promise((r) => setTimeout(r, 350));
    const wait = state.locked ? ` Locked for ${Math.max(1, Math.ceil(state.retryAfter / 60))} min.` : '';
    return fail(`Incorrect password.${wait}`, 401, { failures: state.failures, locked: state.locked }, 'login.failed', `Wrong password (failure ${state.failures})`);
  }

  // 4) Optional TOTP second factor
  const methods = authMethods();
  if (methods.totp) {
    if (!verifyTotp(totp)) {
      const state = recordLoginFailure(`login:${ip}`);
      await new Promise((r) => setTimeout(r, 350));
      return fail('Invalid or missing authenticator code.', 401, { totpRequired: true, failures: state.failures, locked: state.locked }, 'auth.totp_failed', 'Wrong TOTP code');
    }
  }

  // Success
  clearLoginFailures(`login:${ip}`);
  const token = createSessionToken();
  try {
    const store = await getStore();
    await recordAudit(store, { action: 'login.success', ip, detail: methods.totp ? 'Password + TOTP' : 'Password' });
  } catch {
    // ignore
  }

  if (isForm) {
    const res = NextResponse.redirect(new URL(next, req.nextUrl.origin), { status: 303 });
    res.cookies.set(AUTH_COOKIE, token, cookieOptions(Math.floor(AUTH_TTL.sessionMs / 1000)));
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }

  const res = NextResponse.json({ ok: true, redirect: next }, { headers: NO_STORE });
  res.cookies.set(AUTH_COOKIE, token, cookieOptions(Math.floor(AUTH_TTL.sessionMs / 1000)));
  return res;
}

/** Lets the login page (or a script) check whether an existing session is still valid. */
export async function GET(req: NextRequest) {
  const locked = authEnabled();
  const info = locked ? verifySession(req.cookies.get(AUTH_COOKIE)?.value) : null;
  return NextResponse.json(
    { ok: true, locked, authed: !locked || info !== null, methods: authMethods(), expiresAt: info?.expiresAt ?? null },
    { headers: NO_STORE },
  );
}
