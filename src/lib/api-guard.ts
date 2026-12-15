import { NextResponse, type NextRequest } from 'next/server';
import { recordAudit, type AuditAction } from './audit';
import { checkRate } from './ratelimit';
import { clientIp, csrfBlocked } from './security';
import { getStore } from './store';

/**
 * Shared guard for state-changing dashboard API routes.
 *
 * Layers:
 *  - cross-origin / CSRF rejection (Origin + Sec-Fetch-Site must be same-origin when present)
 *  - per-IP rate limiting with a Retry-After hint
 *  - audit trail on rejection
 *
 * Returns a NextResponse when the request must be stopped, otherwise null.
 */
export async function guardMutation(
  req: NextRequest,
  opts: {
    rateKey: string;
    limit: number;
    windowMs: number;
    action?: AuditAction;
    detail?: string;
  },
): Promise<NextResponse | null> {
  if (csrfBlocked(req)) {
    try {
      const store = await getStore();
      await recordAudit(store, {
        action: 'csrf.blocked',
        ip: clientIp(req.headers),
        detail: `${req.method} ${new URL(req.url).pathname} from ${req.headers.get('origin') ?? req.headers.get('sec-fetch-site') ?? 'unknown origin'}`,
      });
    } catch {
      // ignore
    }
    return NextResponse.json(
      { ok: false, error: 'Cross-origin request blocked.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const ip = clientIp(req.headers);
  const rate = checkRate(`${opts.rateKey}:${ip}`, opts.limit, opts.windowMs);
  if (!rate.ok) {
    try {
      const store = await getStore();
      await recordAudit(store, {
        action: 'ratelimit.blocked',
        ip,
        detail: `${req.method} ${new URL(req.url).pathname} — limit ${opts.limit}/${Math.round(opts.windowMs / 1000)}s`,
      });
    } catch {
      // ignore
    }
    return NextResponse.json(
      { ok: false, error: 'Too many requests — slow down and try again shortly.' },
      { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': String(rate.retryAfter) } },
    );
  }

  return null;
}
