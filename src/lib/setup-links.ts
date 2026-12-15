import { AUTH_TTL, magicLinkToken, setupLinkToken } from './auth';

/**
 * Builds the one-time links the owner can mint from the server environment.
 * They are signed with LIGHTSEC_SETUP_KEY (or the session secret, or the
 * built-in default) and expire quickly, so they are safe to open on a phone
 * or another browser when the password form is inconvenient.
 */

export function buildMagicLink(origin: string, now: number = Date.now()): { url: string; expiresAt: number; ttlMinutes: number } {
  const expiresAt = now + AUTH_TTL.magicLinkMs;
  const token = magicLinkToken(expiresAt);
  const base = origin.replace(/\/$/, '');
  return {
    url: `${base}/api/auth/magic?exp=${expiresAt}&t=${encodeURIComponent(token)}`,
    expiresAt,
    ttlMinutes: Math.round(AUTH_TTL.magicLinkMs / 60_000),
  };
}

export function buildSetupLink(origin: string, now: number = Date.now()): { url: string; expiresAt: number; ttlMinutes: number } {
  const expiresAt = now + AUTH_TTL.setupLinkMs;
  const token = setupLinkToken(expiresAt);
  const base = origin.replace(/\/$/, '');
  return {
    url: `${base}/api/auth/setup?exp=${expiresAt}&t=${encodeURIComponent(token)}`,
    expiresAt,
    ttlMinutes: Math.round(AUTH_TTL.setupLinkMs / 60_000),
  };
}
