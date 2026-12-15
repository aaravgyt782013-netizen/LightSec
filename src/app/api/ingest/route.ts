import { NextResponse, type NextRequest } from 'next/server';
import { powChallengeId } from '@/lib/honeypot';
import { ingestEvent } from '@/lib/pipeline';
import { checkRate } from '@/lib/ratelimit';
import { ingestSchema, signalFingerprintSchema } from '@/lib/schemas';
import { getStore } from '@/lib/store';
import type { EventType } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };

function clientIp(req: NextRequest): string {
  const h = req.headers;
  return (
    h.get('x-real-ip') ||
    h.get('x-vercel-forwarded-for') ||
    h.get('cf-connecting-ip') ||
    (h.get('x-forwarded-for') || '').split(',')[0].trim() ||
    '0.0.0.0'
  );
}

function ok(res: NextResponse) {
  for (const [k, v] of Object.entries(NO_STORE)) res.headers.set(k, v);
  return res;
}

export async function GET() {
  return ok(NextResponse.json({ ok: true, service: 'lightsec-ingest' }));
}

export async function POST(req: NextRequest) {
  const ip = clientIp(req);

  // Reject obviously foreign cross-site browser posts. The honeypot page posts
  // same-origin; sendBeacon and form posts carry Origin. Non-browser clients
  // (curl, stealers) send no Origin and are allowed through.
  const origin = req.headers.get('origin');
  if (origin && origin !== 'null') {
    try {
      const oh = new URL(origin).host.toLowerCase();
      const allowed = new Set<string>([req.nextUrl.host.toLowerCase()]);
      const fh = req.headers.get('x-forwarded-host');
      if (fh) allowed.add(fh.split(',')[0].trim().toLowerCase());
      if (!allowed.has(oh)) {
        return ok(NextResponse.json({ ok: false, error: 'cross-origin' }, { status: 403 }));
      }
    } catch {
      return ok(NextResponse.json({ ok: false, error: 'cross-origin' }, { status: 403 }));
    }
  }

  const rate = checkRate(`ingest:${ip}`, 300, 60_000);
  if (!rate.ok) {
    return ok(NextResponse.json({ ok: false }, { status: 429, headers: { 'Retry-After': String(rate.retryAfter) } }));
  }

  const contentType = (req.headers.get('content-type') || '').toLowerCase();
  let raw: unknown = null;
  let fromForm = false;

  try {
    if (contentType.includes('application/json')) {
      raw = await req.json();
    } else if (contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data')) {
      fromForm = true;
      const form = await req.formData();
      const obj: Record<string, unknown> = {};
      for (const [k, v] of form.entries()) obj[k] = typeof v === 'string' ? v : undefined;
      raw = obj;
    } else if (contentType.includes('text/plain')) {
      // sendBeacon with a string body sometimes arrives as text/plain.
      raw = JSON.parse(await req.text());
    } else {
      // Last resort: try JSON.
      raw = await req.json();
    }
  } catch {
    return ok(NextResponse.json({ ok: false, error: 'invalid body' }, { status: 400 }));
  }

  // Normalise form posts into the same shape as the JSON beacon payload.
  let candidate: Record<string, unknown>;
  if (fromForm) {
    const f = raw as Record<string, unknown>;
    candidate = {
      slug: typeof f.slug === 'string' ? f.slug : null,
      type: typeof f.type === 'string' ? f.type : 'submit',
      data: {
        identity: typeof f.identity === 'string' ? f.identity.slice(0, 200) : undefined,
        secret: typeof f.secret === 'string' ? f.secret.slice(0, 200) : undefined,
        via: typeof f.via === 'string' && f.via ? f.via.slice(0, 20) : 'form',
        channel: typeof f.via === 'string' && f.via === 'form' ? 'page' : 'direct-post',
        captcha: {
          id: typeof f.captcha_id === 'string' ? f.captcha_id.slice(0, 64) : undefined,
          nonce: typeof f.captcha_nonce === 'string' && f.captcha_nonce ? f.captcha_nonce.slice(0, 32) : undefined,
          ms: f.captcha_ts !== undefined && f.captcha_ts !== '' ? Number(f.captcha_ts) : null,
          present: typeof f.captcha_id === 'string' && f.captcha_id.length > 0,
        },
        sid: 'form-' + Math.random().toString(36).slice(2, 10),
      },
    };
  } else if (raw && typeof raw === 'object' && 'data' in (raw as Record<string, unknown>)) {
    candidate = raw as Record<string, unknown>;
  } else {
    // Legacy / direct stealer POST: { slug?, username|identity|email, password|secret }
    const flat = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const type: EventType = typeof flat.type === 'string' ? (flat.type as EventType) : 'visit';
    const identity = flat.identity ?? flat.username ?? flat.email ?? flat.login ?? undefined;
    const secret = flat.password ?? flat.pass ?? flat.secret ?? undefined;
    const known = new Set(['slug', 'type', 'identity', 'username', 'email', 'login', 'password', 'pass', 'secret', 'captcha', 'captcha_id', 'captcha_nonce', 'captcha_ts']);
    const extras: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(flat)) {
      if (!known.has(k) && typeof v !== 'object') extras[k] = v;
    }
    candidate = {
      slug: typeof flat.slug === 'string' ? flat.slug : null,
      type: identity !== undefined || secret !== undefined ? 'submit' : type,
      data: {
        identity: typeof identity === 'string' ? identity.slice(0, 200) : undefined,
        secret: typeof secret === 'string' ? secret.slice(0, 200) : undefined,
        via: identity !== undefined || secret !== undefined ? 'direct-post' : undefined,
        channel: 'direct-post',
        captcha:
          flat.captcha && typeof flat.captcha === 'object'
            ? flat.captcha
            : flat.captcha_id || flat.captcha_nonce
              ? { id: flat.captcha_id, nonce: flat.captcha_nonce, ms: flat.captcha_ts !== undefined ? Number(flat.captcha_ts) : null, present: true }
              : undefined,
        ...extras,
      },
    };
  }

  const parsed = ingestSchema.safeParse(candidate);
  if (!parsed.success) {
    return ok(NextResponse.json({ ok: false, error: 'invalid payload' }, { status: 400 }));
  }

  const data = { ...(parsed.data.data ?? {}) } as Record<string, unknown>;
  // Sanitize the fingerprint sub-object (keeps only known keys, all bounded).
  if (data.fingerprint && typeof data.fingerprint === 'object') {
    const fpParsed = signalFingerprintSchema.safeParse(data.fingerprint);
    data.fingerprint = fpParsed.success ? fpParsed.data : {};
  }
  // Drop anything oversized that slipped through.
  for (const [k, v] of Object.entries(data)) {
    if (typeof v === 'string' && v.length > 2000) data[k] = v.slice(0, 2000);
  }

  // Proof-of-work details: carried either as data.captcha or flat fields.
  const captchaRaw = (data.captcha && typeof data.captcha === 'object' ? data.captcha : null) as
    | { id?: unknown; nonce?: unknown; ms?: unknown; present?: unknown }
    | null;
  const captcha = captchaRaw
    ? {
        id: typeof captchaRaw.id === 'string' ? captchaRaw.id : undefined,
        nonce: typeof captchaRaw.nonce === 'string' && captchaRaw.nonce ? captchaRaw.nonce : undefined,
        ms: typeof captchaRaw.ms === 'number' && Number.isFinite(captchaRaw.ms) ? captchaRaw.ms : null,
        present: Boolean(captchaRaw.present),
      }
    : undefined;
  delete data.captcha;

  try {
    const store = await getStore();
    // Expected challenge id for captcha-enabled traps (current or previous minute bucket).
    let expectedId: string | undefined;
    if (parsed.data.slug) {
      const trap = await store.getTrapBySlug(parsed.data.slug);
      if (trap?.captcha) {
        const now = Date.now();
        const cur = powChallengeId(trap.slug, now);
        const prev = powChallengeId(trap.slug, now - 60_000);
        expectedId = captcha?.id && captcha.id === prev ? prev : cur;
      }
    }
    const result = await ingestEvent(store, req.headers, {
      slug: parsed.data.slug,
      type: parsed.data.type,
      data,
      captcha: captcha ? { ...captcha, expectedId } : expectedId ? { expectedId } : undefined,
      canaryKey: typeof (data as Record<string, unknown>).__canary === 'string' ? String((data as Record<string, unknown>).__canary) : undefined,
    });
    return ok(
      NextResponse.json({
        ok: true,
        dossierId: result.dossier.id,
        riskScore: result.dossier.riskScore,
        riskLevel: result.dossier.riskLevel,
      }),
    );
  } catch (err) {
    console.error('[lightsec] ingest failed', err);
    return ok(NextResponse.json({ ok: false }, { status: 500 }));
  }
}
