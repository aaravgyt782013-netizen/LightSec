const globalKey = '__lightsec_ratelimit__';
const g = globalThis as unknown as Record<string, Map<string, { count: number; resetAt: number }> | undefined>;

function buckets(): Map<string, { count: number; resetAt: number }> {
  if (!g[globalKey]) g[globalKey] = new Map();
  return g[globalKey]!;
}

export interface RateResult {
  ok: boolean;
  /** Seconds until the window resets (for a Retry-After header). */
  retryAfter: number;
  remaining: number;
}

/** Sliding-ish fixed-window rate limiter. */
export function checkRate(key: string, limit: number, windowMs: number): RateResult {
  const map = buckets();
  const now = Date.now();
  const cur = map.get(key);
  if (!cur || cur.resetAt <= now) {
    map.set(key, { count: 1, resetAt: now + windowMs });
    if (map.size > 5000) {
      const oldest = map.keys().next().value;
      if (oldest) map.delete(oldest);
    }
    return { ok: true, retryAfter: 0, remaining: Math.max(0, limit - 1) };
  }
  if (cur.count >= limit) {
    return { ok: false, retryAfter: Math.max(1, Math.ceil((cur.resetAt - now) / 1000)), remaining: 0 };
  }
  cur.count += 1;
  return { ok: true, retryAfter: 0, remaining: Math.max(0, limit - cur.count) };
}

/** Simple fixed-window rate limiter. Returns false when the caller is over the limit. */
export function allow(key: string, limit: number, windowMs: number): boolean {
  return checkRate(key, limit, windowMs).ok;
}

/* ------------------------------------------------------------------ */
/* Progressive lockout for the dashboard sign-in                       */
/* ------------------------------------------------------------------ */

interface FailureState {
  count: number;
  firstAt: number;
  lockedUntil: number;
}

const failureKey = '__lightsec_login_failures__';
const fg = globalThis as unknown as Record<string, Map<string, FailureState> | undefined>;

function failures(): Map<string, FailureState> {
  if (!fg[failureKey]) fg[failureKey] = new Map();
  return fg[failureKey]!;
}

const FAILURE_WINDOW_MS = 15 * 60 * 1000;
const LOCK_STEPS_MS = [0, 0, 0, 0, 30_000, 60_000, 5 * 60_000, 15 * 60_000]; // failures 1-4 free, then progressive

export interface LockoutState {
  locked: boolean;
  retryAfter: number;
  failures: number;
}

export function loginLockout(key: string): LockoutState {
  const map = failures();
  const now = Date.now();
  const cur = map.get(key);
  if (!cur || now - cur.firstAt > FAILURE_WINDOW_MS) return { locked: false, retryAfter: 0, failures: 0 };
  if (cur.lockedUntil > now) {
    return { locked: true, retryAfter: Math.ceil((cur.lockedUntil - now) / 1000), failures: cur.count };
  }
  return { locked: false, retryAfter: 0, failures: cur.count };
}

export function recordLoginFailure(key: string): LockoutState {
  const map = failures();
  const now = Date.now();
  const cur = map.get(key);
  const fresh = !cur || now - cur.firstAt > FAILURE_WINDOW_MS;
  const count = fresh ? 1 : cur.count + 1;
  const step = Math.min(count, LOCK_STEPS_MS.length - 1);
  const lock = LOCK_STEPS_MS[step] ?? 0;
  map.set(key, { count, firstAt: fresh ? now : cur.firstAt, lockedUntil: lock ? now + lock : 0 });
  if (map.size > 2000) {
    const oldest = map.keys().next().value;
    if (oldest) map.delete(oldest);
  }
  return { locked: lock > 0, retryAfter: Math.ceil(lock / 1000), failures: count };
}

export function clearLoginFailures(key: string): void {
  failures().delete(key);
}
