import { NextResponse, type NextRequest } from 'next/server';
import { recordAudit } from '@/lib/audit';
import {
  AUTH_COOKIE,
  AUTH_TTL,
  authEnabled,
  authMethods,
  checkPassword,
  createSessionToken,
  verifySetupLinkToken,
  verifyTotp,
} from '@/lib/auth';
import { checkRate } from '@/lib/ratelimit';
import { clientIp } from '@/lib/security';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Setup link / form.
 *
 *   GET  /api/auth/setup?exp=…&t=…   → a plain server-rendered form (works with
 *                                      JavaScript disabled and without any
 *                                      client hydration, so it cannot break).
 *   POST /api/auth/setup?exp=…&t=…   → verifies the password (and TOTP when
 *                                      configured), sets the session cookie and
 *                                      redirects to the dashboard.
 *
 * The link token is signed with the server's own setup key, so the owner can
 * always get in from a machine that can read the deployment environment, even
 * if the password stored in the host's dashboard is mistyped or unreadable.
 */
function page(title: string, body: string, status = 200): NextResponse {
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>${esc(title)}</title>
<style>
  :root{color-scheme:dark}
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:grid;place-items:center;background:#05070c;color:#e7ecf5;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:24px}
  .card{width:100%;max-width:380px;background:#0b101b;border:1px solid #1e2940;border-radius:18px;padding:28px 26px;box-shadow:0 30px 80px -30px rgba(0,0,0,.7)}
  .brand{display:flex;align-items:center;gap:10px;font-weight:700;letter-spacing:-.01em}
  .dot{width:26px;height:26px;border-radius:8px;background:#b8f03d;display:grid;place-items:center;color:#05070c;font-weight:800;font-size:14px}
  h1{font-size:19px;margin:18px 0 6px;letter-spacing:-.02em}
  p{color:#93a1bb;font-size:13px;line-height:1.55;margin:0 0 18px}
  label{display:block;font-size:12px;color:#c6d0e2;margin:12px 0 6px;font-weight:500}
  input{width:100%;background:#070b13;border:1px solid #24314b;border-radius:10px;color:#e7ecf5;padding:11px 12px;font-size:14px;font-family:inherit;outline:none}
  input:focus{border-color:#b8f03d;box-shadow:0 0 0 3px rgba(184,240,61,.14)}
  button{width:100%;margin-top:18px;background:#b8f03d;color:#05070c;border:0;border-radius:10px;padding:12px;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit}
  button:hover{filter:brightness(1.06)}
  .err{margin-top:14px;background:rgba(255,77,109,.12);border:1px solid rgba(255,77,109,.35);color:#ffb3c1;border-radius:10px;padding:10px 12px;font-size:12.5px}
  .hint{margin-top:16px;color:#6f7d96;font-size:11.5px;line-height:1.5}
  code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;color:#c6d0e2}
</style></head>
<body><main class="card">
  <div class="brand"><span class="dot">L</span> LightSec</div>
  ${body}
</main></body></html>`;
  return new NextResponse(html, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', ...NO_STORE },
  });
}

function form(exp: string, t: string, next: string, error?: string, totp = false): string {
  const q = `exp=${encodeURIComponent(exp)}&t=${encodeURIComponent(t)}`;
  return `
  <h1>Unlock the dashboard</h1>
  <p>This one-time setup link is valid for a short time. Enter your dashboard password to continue.</p>
  <form method="post" action="/api/auth/setup?${q}" autocomplete="off">
    <input type="hidden" name="next" value="${esc(next)}">
    <label for="pw">Dashboard password</label>
    <input id="pw" name="password" type="password" placeholder="••••••••••••" autofocus autocomplete="current-password" required>
    ${totp ? `<label for="totp">Authenticator code</label><input id="totp" name="totp" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="6-digit code" autocomplete="one-time-code" required>` : ''}
    <button type="submit">Unlock dashboard</button>
  </form>
  ${error ? `<div class="err">${esc(error)}</div>` : ''}
  <p class="hint">The link is signed with this deployment's <code>LIGHTSEC_SETUP_KEY</code> (or its session secret) and expires automatically. Generate a fresh one from <code>/app/settings</code> whenever you need it.</p>`;
}

export async function GET(req: NextRequest) {
  const ip = clientIp(req.headers);
  if (!checkRate(`setup-get:${ip}`, 30, 60_000).ok) {
    return page('LightSec', '<h1>Slow down</h1><p>Too many requests. Try again in a minute.</p>', 429);
  }
  const exp = req.nextUrl.searchParams.get('exp') ?? '';
  const t = req.nextUrl.searchParams.get('t') ?? '';
  const next = req.nextUrl.searchParams.get('next') ?? '/app';

  if (!verifySetupLinkToken(exp, t)) {
    return page(
      'LightSec · link expired',
      `<h1>This link is invalid or expired</h1><p>Setup links are short-lived. Generate a fresh one from the Settings page, or sign in with the password form.</p><p><a href="/app/login" style="color:#b8f03d">Go to sign in</a></p>`,
      403,
    );
  }
  const totp = authEnabled() && authMethods().totp;
  return page('LightSec · unlock dashboard', form(exp, t, next, undefined, totp));
}

export async function POST(req: NextRequest) {
  const ip = clientIp(req.headers);
  if (!checkRate(`setup-post:${ip}`, 15, 60_000).ok) {
    return page('LightSec', '<h1>Slow down</h1><p>Too many attempts. Try again in a minute.</p>', 429);
  }
  const exp = req.nextUrl.searchParams.get('exp') ?? '';
  const t = req.nextUrl.searchParams.get('t') ?? '';
  if (!verifySetupLinkToken(exp, t)) {
    return page('LightSec · link expired', '<h1>This link is invalid or expired</h1><p>Generate a fresh one from the Settings page.</p>', 403);
  }

  let password = '';
  let totp = '';
  let next = '/app';
  try {
    const contentType = (req.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('application/json')) {
      const body = (await req.json()) as { password?: string; totp?: string; next?: string };
      password = typeof body.password === 'string' ? body.password : '';
      totp = typeof body.totp === 'string' ? body.totp : '';
      next = typeof body.next === 'string' && body.next.startsWith('/app') && !body.next.startsWith('//') ? body.next : '/app';
    } else {
      const fd = await req.formData();
      password = String(fd.get('password') ?? '');
      totp = String(fd.get('totp') ?? '');
      const rawNext = String(fd.get('next') ?? '/app');
      next = rawNext.startsWith('/app') && !rawNext.startsWith('//') ? rawNext : '/app';
    }
  } catch {
    return page('LightSec', '<h1>Bad request</h1><p>Could not read the form. Go back and try again.</p>', 400);
  }

  const locked = authEnabled();
  const needsTotp = locked && authMethods().totp;

  if (locked && (!password || !checkPassword(password))) {
    await new Promise((r) => setTimeout(r, 350));
    try {
      const store = await getStore();
      await recordAudit(store, { action: 'login.failed', ip, detail: 'Setup link — wrong password' });
    } catch {
      // ignore
    }
    return page('LightSec · wrong password', form(exp, t, next, 'Incorrect password. Check LIGHTSEC_DASHBOARD_PASSWORD in your Vercel project settings.', needsTotp), 401);
  }
  if (needsTotp && !verifyTotp(totp)) {
    await new Promise((r) => setTimeout(r, 350));
    return page('LightSec · wrong code', form(exp, t, next, 'Invalid authenticator code.', true), 401);
  }

  const token = createSessionToken();
  try {
    const store = await getStore();
    await recordAudit(store, { action: 'login.success', ip, detail: 'Setup link' });
  } catch {
    // ignore
  }

  const res = NextResponse.redirect(new URL(next, req.nextUrl.origin), { status: 303 });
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
