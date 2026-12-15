import { createCipheriv, createDecipheriv, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/**
 * Small, dependency-free crypto helpers used by the LightSec dashboard lock
 * and the capture vault. Every secret stays server-side.
 */

/** Constant-time comparison of two UTF-8 strings (length differences never short-circuit the compare). */
export function constantTimeEqual(a: string, b: string): boolean {
  const ha = createHmac('sha256', 'lightsec:ct-equal:v1').update(a, 'utf8').digest();
  const hb = createHmac('sha256', 'lightsec:ct-equal:v1').update(b, 'utf8').digest();
  return timingSafeEqual(ha, hb);
}

function normalizeSecret(secret: string): string {
  let s = secret;
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) s = s.slice(1, -1);
  return s.trim();
}

/** A password / passphrase coming from the environment, or null when the lock is off. */
export function envSecret(name: string): string | null {
  const raw = process.env[name];
  if (!raw) return null;
  const clean = normalizeSecret(raw);
  return clean.length > 0 ? clean : null;
}

/* ------------------------------------------------------------------ */
/* Password hash (scrypt) — LIGHTSEC_DASHBOARD_PASSWORD_HASH           */
/* Format: scrypt$N$r$p$<salt b64url>$<hash b64url>                    */
/* ------------------------------------------------------------------ */

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 32;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, SCRYPT_KEYLEN, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('base64url')}$${hash.toString('base64url')}`;
}

export function verifyPasswordHash(password: string, stored: string): boolean {
  try {
    const parts = normalizeSecret(stored).split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
    const N = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p) || N < 1024 || N > 1 << 20) return false;
    const salt = Buffer.from(parts[4], 'base64url');
    const expected = Buffer.from(parts[5], 'base64url');
    if (!salt.length || !expected.length) return false;
    const actual = scryptSync(password, salt, expected.length, { N, r, p, maxmem: 128 * N * r * 2 });
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Symmetric encryption (AES-256-GCM) for captured decoy secrets      */
/* ------------------------------------------------------------------ */

const ENC_PREFIX = 'enc.v1.';

function deriveKey(secret: string, salt: Buffer, info: string): Buffer {
  return scryptSync(secret, salt, 32, { N: 8192, r: 8, p: 1 });
}

/**
 * Encrypts a string with AES-256-GCM. Output: `enc.v1.<salt>.<iv>.<tag>.<ciphertext>` (base64url parts).
 * Returns null when no key material is configured.
 */
export function encryptText(plaintext: string, secret: string): string | null {
  try {
    const salt = randomBytes(16);
    const iv = randomBytes(12);
    const key = deriveKey(secret, salt, 'lightsec-vault-v1');
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const ct = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${ENC_PREFIX}${salt.toString('base64url')}.${iv.toString('base64url')}.${tag.toString('base64url')}.${ct.toString('base64url')}`;
  } catch {
    return null;
  }
}

export function isEncrypted(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith(ENC_PREFIX);
}

export function decryptText(payload: string, secret: string): string | null {
  if (!isEncrypted(payload)) return null;
  try {
    const [saltB64, ivB64, tagB64, ctB64] = payload.slice(ENC_PREFIX.length).split('.');
    if (!saltB64 || !ivB64 || !tagB64 || !ctB64) return null;
    const salt = Buffer.from(saltB64, 'base64url');
    const iv = Buffer.from(ivB64, 'base64url');
    const tag = Buffer.from(tagB64, 'base64url');
    const ct = Buffer.from(ctB64, 'base64url');
    const key = deriveKey(secret, salt, 'lightsec-vault-v1');
    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}
