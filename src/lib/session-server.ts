import { getStore } from './store';

/**
 * Server-only session helpers that need the store. Kept out of proxy.ts so the
 * proxy stays a light, fetch-free gate.
 *
 * The revocation cache lives on globalThis (shared by every route bundle in
 * the same Node process) and expires after 1.5 s, so "sign out everywhere"
 * takes effect almost immediately while still avoiding a storage read on every
 * single request.
 */

const REVOKE_KEY = 'auth_revoked_before';
const CACHE_TTL_MS = 1500;

interface RevokeCache {
  value: number;
  at: number;
}

const cacheKey = '__lightsec_revoke_cache__';
const g = globalThis as unknown as Record<string, RevokeCache | undefined>;

/** Global "signed out everywhere" floor: sessions issued before this ms timestamp are rejected. */
export async function currentRevocationFloor(): Promise<number> {
  const cached = g[cacheKey];
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.value;
  let value = 0;
  try {
    const store = await getStore();
    value = Number((await store.getMeta(REVOKE_KEY)) ?? 0) || 0;
  } catch {
    value = 0;
  }
  g[cacheKey] = { value, at: Date.now() };
  return value;
}

export async function setRevocationFloor(now: number = Date.now()): Promise<void> {
  const store = await getStore();
  await store.setMeta(REVOKE_KEY, String(now));
  g[cacheKey] = { value: now, at: now };
}

export function invalidateRevocationCache(): void {
  delete g[cacheKey];
}
