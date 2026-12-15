const globalKey = '__lightsec_ratelimit__';
const g = globalThis as unknown as Record<string, Map<string, { count: number; resetAt: number }> | undefined>;

function buckets(): Map<string, { count: number; resetAt: number }> {
  if (!g[globalKey]) g[globalKey] = new Map();
  return g[globalKey]!;
}

/** Simple fixed-window rate limiter. Returns false when the caller is over the limit. */
export function allow(key: string, limit: number, windowMs: number): boolean {
  const map = buckets();
  const now = Date.now();
  const cur = map.get(key);
  if (!cur || cur.resetAt <= now) {
    map.set(key, { count: 1, resetAt: now + windowMs });
    if (map.size > 5000) {
      const oldest = map.keys().next().value;
      if (oldest) map.delete(oldest);
    }
    return true;
  }
  if (cur.count >= limit) return false;
  cur.count += 1;
  return true;
}
