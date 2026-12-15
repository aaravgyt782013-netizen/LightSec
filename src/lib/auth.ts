import { createHmac, createHash, randomBytes } from 'node:crypto';
import { constantTimeEqual, envSecret, verifyPasswordHash } from './crypto';

/**
 * Dashboard lock.
 *
 * Enabled when any of these environment variables is set:
 *   LIGHTSEC_DASHBOARD_PASSWORD       plain password (trimmed, surrounding quotes stripped)
 *   LIGHTSEC_DASHBOARD_PASSWORD_HASH  scrypt hash: scrypt$N$r$p$salt$hash  (`npm run hash-password`)
 *   LIGHTSEC_DASHBOARD_PASSWORD_SHA256  sha256 hex of the password (for hosts that mangle secrets)
 *
 * Session tokens are signed with the configured secret so that changing the
 * password (or rotating LIGHTSEC_SESSION_SECRET) invalidates every cookie.
 * Sessions include an expiry + a server-side revocation floor, which gives
 * us "log out everywhere". If LIGHTSEC_TOTP_SECRET is set, sign-in additionally
 * requires a 6-digit code from any authenticator app.
 *
 * When no variable is set the dashboard is open (local dev / Arena preview).
 */

export const AUTH_COOKIE = 'ls_auth';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days (was 30)
const MAGIC_LINK_TTL_MS = 1000 * 60 * 10; // 10 minutes (links minted from the Security center)
const SETUP_LINK_TTL_MS = 1000 * 60 * 30; // 30 minutes (links minted from the Security center)
/** Upper bound accepted for links minted offline via `npm run magic-link` (24 h). */
const LINK_MAX_FUTURE_MS = 1000 * 60 * 60 * 24;

/** The secret the session HMAC is derived from (never the raw hash/plaintext). */
export function authSecret(): string | null {
  const plain = envSecret('LIGHTSEC_DASHBOARD_PASSWORD');
  const hash = envSecret('LIGHTSEC_DASHBOARD_PASSWORD_HASH');
  const sha = envSecret('LIGHTSEC_DASHBOARD_PASSWORD_SHA256');
  if (!plain && !hash && !sha) return null;
  return createHmac('sha256', envSecret('LIGHTSEC_SESSION_SECRET') ?? 'lightsec-session-v2')
    .update(`${plain ?? ''}|${hash ?? ''}|${sha ?? ''}`)
    .digest('hex');
}

export function authEnabled(): boolean {
  return authSecret() !== null;
}

export function dashboardPassword(): string | null {
  return envSecret('LIGHTSEC_DASHBOARD_PASSWORD');
}

/** Which verification methods are configured (for the login page / settings). */
export function authMethods(): { password: boolean; hash: boolean; sha256: boolean; totp: boolean } {
  return {
    password: envSecret('LIGHTSEC_DASHBOARD_PASSWORD') !== null,
    hash: envSecret('LIGHTSEC_DASHBOARD_PASSWORD_HASH') !== null,
    sha256: envSecret('LIGHTSEC_DASHBOARD_PASSWORD_SHA256') !== null,
    totp: envSecret('LIGHTSEC_TOTP_SECRET') !== null,
  };
}

export function checkPassword(candidate: string): boolean {
  const plain = envSecret('LIGHTSEC_DASHBOARD_PASSWORD');
  const hash = envSecret('LIGHTSEC_DASHBOARD_PASSWORD_HASH');
  const sha = envSecret('LIGHTSEC_DASHBOARD_PASSWORD_SHA256');
  if (!plain && !hash && !sha) return true;
  if (typeof candidate !== 'string' || candidate.length === 0 || candidate.length > 512) return false;

  // Try both the raw value and the trimmed value: a password pasted with a
  // stray space/newline should still work.
  const variants = candidate === candidate.trim() ? [candidate] : [candidate, candidate.trim()];
  for (const v of variants) {
    if (plain && constantTimeEqual(v, plain)) return true;
    if (hash && verifyPasswordHash(v, hash)) return true;
    if (sha) {
      const digest = createHash('sha256').update(v, 'utf8').digest('hex');
      if (constantTimeEqual(digest.toLowerCase(), sha.toLowerCase())) return true;
    }
  }
  return false;
}

/* ------------------------------------------------------------------ */
/* Sessions: signed payload + expiry + revocation floor                */
/* ------------------------------------------------------------------ */

function sign(payload: string): string {
  const secret = authSecret() ?? 'open';
  return createHmac('sha256', secret).update(`lightsec-session-v2:${payload}`).digest('base64url');
}

export interface SessionInfo {
  /** ms timestamp the session was issued (used for server-side revocation). */
  issuedAt: number;
  /** ms timestamp the session expires. */
  expiresAt: number;
}

/** Creates a signed session token valid for `ttlMs` (default 7 days). */
export function createSessionToken(ttlMs: number = SESSION_TTL_MS): string {
  const issuedAt = Date.now();
  const exp = issuedAt + ttlMs;
  const nonce = randomBytes(9).toString('base64url');
  const payload = `v3.${issuedAt}.${exp}.${nonce}`;
  return `${payload}.${sign(payload)}`;
}

/** Alias kept for older call sites. */
export function sessionToken(_password: string): string {
  return createSessionToken();
}

/** Verifies signature + expiry and returns the session timestamps, or null. */
export function verifySession(token: string | undefined | null): SessionInfo | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 5 || parts[0] !== 'v3') return null;
  const [, iatStr, expStr, nonce, sig] = parts;
  const payload = `v3.${iatStr}.${expStr}.${nonce}`;
  if (!constantTimeEqual(sig, sign(payload))) return null;
  const issuedAt = Number(iatStr);
  const expiresAt = Number(expStr);
  const now = Date.now();
  if (!Number.isFinite(issuedAt) || !Number.isFinite(expiresAt)) return null;
  if (expiresAt <= now || issuedAt > now + 60_000) return null;
  return { issuedAt, expiresAt };
}

/** Back-compat boolean check (signature + expiry only). */
export function verifySessionToken(token: string | undefined | null): boolean {
  if (!authEnabled()) return true;
  return verifySession(token) !== null;
}

/** How long a session cookie should live, given the token expiry. */
export function sessionMaxAgeSeconds(token: string): number {
  const info = verifySession(token);
  if (!info) return 0;
  return Math.max(1, Math.floor((info.expiresAt - Date.now()) / 1000));
}

/* ------------------------------------------------------------------ */
/* One-time links (magic sign-in + first-run setup)                    */
/* ------------------------------------------------------------------ */

/**
 * Key derivation for one-time links. Prefers LIGHTSEC_SETUP_KEY, then the
 * session secret, then a hard-coded public constant for a fresh deploy with no
 * env vars at all. This means the owner can always mint a sign-in link from
 * the server's own environment — and the link can never be guessed from a
 * password that is not known.
 */
export function linkKey(): string {
  return envSecret('LIGHTSEC_SETUP_KEY') ?? authSecret() ?? 'lightsec-setup-link-v1';
}

export function magicLinkToken(expiresAt: number): string {
  const bucket = Math.floor(expiresAt / 60_000);
  return createHmac('sha256', linkKey()).update(`lightsec-magic-link:${bucket}`).digest('base64url').slice(0, 32);
}

export function verifyMagicLinkToken(expiresAtRaw: string | null, token: string | null): boolean {
  const exp = Number(expiresAtRaw);
  const now = Date.now();
  if (!expiresAtRaw || !token) return false;
  if (!Number.isFinite(exp) || exp <= now || exp > now + LINK_MAX_FUTURE_MS) return false;
  const expected = magicLinkToken(exp);
  return constantTimeEqual(token, expected);
}

export function setupLinkToken(expiresAt: number): string {
  const bucket = Math.floor(expiresAt / 60_000);
  return createHmac('sha256', linkKey()).update(`lightsec-setup-link:${bucket}`).digest('base64url').slice(0, 32);
}

export function verifySetupLinkToken(expiresAtRaw: string | null, token: string | null): boolean {
  const exp = Number(expiresAtRaw);
  const now = Date.now();
  if (!expiresAtRaw || !token) return false;
  if (!Number.isFinite(exp) || exp <= now || exp > now + LINK_MAX_FUTURE_MS) return false;
  return constantTimeEqual(token, setupLinkToken(exp));
}

export const AUTH_TTL = { sessionMs: SESSION_TTL_MS, magicLinkMs: MAGIC_LINK_TTL_MS, setupLinkMs: SETUP_LINK_TTL_MS };

/* ------------------------------------------------------------------ */
/* TOTP (RFC 6238) — optional second factor                            */
/* ------------------------------------------------------------------ */

const B32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = B32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32_ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function totpSecret(): string | null {
  const raw = envSecret('LIGHTSEC_TOTP_SECRET');
  return raw ? raw.replace(/\s+/g, '').toUpperCase() : null;
}

function hotp(secret: Buffer, counter: number): string {
  const buf = Buffer.alloc(8);
  let c = counter;
  for (let i = 7; i >= 0; i--) {
    buf[i] = c & 0xff;
    c = Math.floor(c / 256);
  }
  const digest = createHmac('sha1', secret).update(buf).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const code = ((digest[offset] & 0x7f) << 24) | ((digest[offset + 1] & 0xff) << 16) | ((digest[offset + 2] & 0xff) << 8) | (digest[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, '0');
}

/** Verifies a 6-digit TOTP code with ±1 step (30 s) tolerance. */
export function verifyTotp(code: string | undefined | null): boolean {
  const secretB32 = totpSecret();
  if (!secretB32) return true;
  if (!code) return false;
  const clean = String(code).replace(/\D/g, '');
  if (clean.length !== 6) return false;
  const key = base32Decode(secretB32);
  if (key.length < 10) return false;
  const step = Math.floor(Date.now() / 30_000);
  for (const drift of [-1, 0, 1]) {
    if (constantTimeEqual(clean, hotp(key, step + drift))) return true;
  }
  return false;
}

/** otpauth:// URL for authenticator apps (QR-able). */
export function totpUri(label = 'LightSec dashboard'): string | null {
  const secretB32 = totpSecret();
  if (!secretB32) return null;
  return `otpauth://totp/${encodeURIComponent(label)}?secret=${secretB32}&issuer=LightSec&algorithm=SHA1&digits=6&period=30`;
}
