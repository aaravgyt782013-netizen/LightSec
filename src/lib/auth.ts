import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Optional dashboard lock.
 *
 * When LIGHTSEC_DASHBOARD_PASSWORD is set, the /app dashboard and its APIs
 * require a session cookie derived from that password. When it is not set,
 * the dashboard is open (handy for local dev / Arena preview).
 */

export const AUTH_COOKIE = 'ls_auth';
const TOKEN_CONTEXT = 'lightsec-dashboard-session-v1';

export function dashboardPassword(): string | null {
  const pw = process.env.LIGHTSEC_DASHBOARD_PASSWORD;
  return pw && pw.trim().length > 0 ? pw.trim() : null;
}

export function authEnabled(): boolean {
  return dashboardPassword() !== null;
}

export function sessionToken(password: string): string {
  return createHmac('sha256', password).update(TOKEN_CONTEXT).digest('hex');
}

export function verifySessionToken(token: string | undefined | null): boolean {
  const pw = dashboardPassword();
  if (!pw) return true;
  if (!token) return false;
  const expected = sessionToken(pw);
  try {
    const a = Buffer.from(token, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function checkPassword(candidate: string): boolean {
  const pw = dashboardPassword();
  if (!pw) return true;
  const a = Buffer.from(candidate, 'utf8');
  const b = Buffer.from(pw, 'utf8');
  if (a.length !== b.length) {
    // still run a comparison to keep timing uniform
    timingSafeEqual(b, b);
    return false;
  }
  return timingSafeEqual(a, b);
}
