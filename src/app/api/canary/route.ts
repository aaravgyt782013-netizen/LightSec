import { NextResponse, type NextRequest } from 'next/server';
import { CANARY_IDS } from '@/lib/canary';
import { ingestEvent } from '@/lib/pipeline';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Canary bait API: /api/canary (and /api/canary?k=api).
 *
 * Advertised in the X-LightSec-Canary response header on the public pages.
 * It is public (the proxy whitelists it) and deliberately looks like a
 * tempting internal endpoint. Any request is recorded as a canary hit.
 */
export async function GET(req: NextRequest) {
  const keyParam = req.nextUrl.searchParams.get('k') ?? 'api';
  const def = CANARY_IDS[keyParam] ?? CANARY_IDS.api;
  try {
    const store = await getStore();
    await ingestEvent(store, req.headers, {
      slug: null,
      type: 'visit',
      data: { channel: 'canary', page: req.nextUrl.pathname + req.nextUrl.search },
      canaryKey: def.token,
    });
  } catch {
    // ignore
  }
  return NextResponse.json(
    { ok: false, error: 'Not found' },
    { status: 404, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } },
  );
}

export async function POST(req: NextRequest) {
  return GET(req);
}
