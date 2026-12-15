import { envSecret } from './crypto';
import { normalizeIp } from './utils';

/**
 * Request-level security helpers shared by the proxy and the API routes.
 */

export function clientIp(headers: Headers): string {
  const candidates = [
    headers.get('x-real-ip'),
    headers.get('x-vercel-forwarded-for'),
    headers.get('cf-connecting-ip'),
    headers.get('x-forwarded-for'),
  ];
  for (const c of candidates) {
    if (c && c.trim()) return normalizeIp(c);
  }
  return '0.0.0.0';
}

/** True when the caller lives on the loopback interface (local dev). */
export function isLocalRequest(headers: Headers): boolean {
  const ip = clientIp(headers);
  return ip === '127.0.0.1' || ip === '::1' || ip === '0.0.0.0' || ip === 'localhost';
}

/**
 * CSRF / cross-origin guard for state-changing dashboard APIs.
 *
 * Browsers always attach `Origin` (and `Sec-Fetch-Site`) to cross-site fetch()
 * and form POSTs, so a same-origin requirement blocks drive-by requests from
 * other sites. Requests with neither header (curl, servers) are allowed — they
 * are not a CSRF vector because they never carry the victim's cookies
 * automatically. SameSite=Lax on the session cookie is the second layer.
 */
export function csrfBlocked(req: Request): boolean {
  let reqUrl: URL;
  try {
    reqUrl = new URL(req.url);
  } catch {
    return false;
  }
  const origin = req.headers.get('origin');
  if (origin) {
    if (origin === 'null') return true;
    let originHost: string;
    try {
      originHost = new URL(origin).host.toLowerCase();
    } catch {
      return true;
    }
    const allowed = new Set<string>([reqUrl.host.toLowerCase()]);
    const forwardedHost = req.headers.get('x-forwarded-host');
    if (forwardedHost) allowed.add(forwardedHost.split(',')[0].trim().toLowerCase());
    const host = req.headers.get('host');
    if (host) allowed.add(host.toLowerCase());
    const appOrigin = process.env.APP_ORIGIN;
    if (appOrigin) {
      try {
        allowed.add(new URL(appOrigin).host.toLowerCase());
      } catch {
        // ignore malformed APP_ORIGIN
      }
    }
    return !allowed.has(originHost);
  }
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin' && site !== 'none') return true;
  return false;
}

/**
 * The key used to encrypt captured decoy secrets at rest (AES-256-GCM).
 * Derived from LIGHTSEC_CAPTURE_KEY, falling back to the dashboard password
 * when the lock is enabled. Returns null when neither is configured, in which
 * case captures are stored as-is (local dev only).
 */
export function captureKey(): string | null {
  return envSecret('LIGHTSEC_CAPTURE_KEY') ?? envSecret('LIGHTSEC_DASHBOARD_PASSWORD') ?? envSecret('LIGHTSEC_DASHBOARD_PASSWORD_HASH');
}

export function captureEncryptionActive(): boolean {
  return captureKey() !== null;
}

/* ------------------------------------------------------------------ */
/* Security headers + Content-Security-Policy                          */
/* ------------------------------------------------------------------ */

const DASHBOARD_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const HONEYPOT_CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  "img-src data:",
  "connect-src 'self'",
  "form-action 'self'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join('; ');

const PUBLIC_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

/**
 * Applies the full security header set to a proxied API response (used from
 * src/proxy.ts so even Next.js route handlers get CSP + hardening headers).
 */
export function hardenApiResponse(res: Response, pathname: string): void {
  const h = res.headers;
  if (!h.has('Content-Security-Policy')) h.set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
  if (!h.has('X-Content-Type-Options')) h.set('X-Content-Type-Options', 'nosniff');
  if (!h.has('Referrer-Policy')) h.set('Referrer-Policy', 'no-referrer');
  if (!h.has('X-Frame-Options')) h.set('X-Frame-Options', 'DENY');
  if (!h.has('Permissions-Policy')) h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  if (!h.has('Cross-Origin-Resource-Policy')) h.set('Cross-Origin-Resource-Policy', 'same-origin');
  if (pathname.startsWith('/api/')) h.set('X-Robots-Tag', 'noindex, nofollow');
  if (process.env.NODE_ENV === 'production' && !h.has('Strict-Transport-Security')) {
    h.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  }
}

export const CSP = {
  dashboard: DASHBOARD_CSP,
  honeypot: HONEYPOT_CSP,
  public: PUBLIC_CSP,
};
