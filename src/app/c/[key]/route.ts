import { NextResponse, type NextRequest } from 'next/server';
import { CANARY_IDS } from '@/lib/canary';
import { ingestEvent } from '@/lib/pipeline';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store, max-age=0',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'X-Content-Type-Options': 'nosniff',
};

function notFoundBody(): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Not found</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#0b1220;color:#e2e8f0}main{text-align:center;padding:32px}h1{font-size:22px;margin:0 0 8px}p{color:#94a3b8;font-size:14px;margin:0}</style></head><body><main><h1>404</h1><p>The page you are looking for does not exist.</p></main></body></html>`;
}

/**
 * Canary endpoint: /c/<key>
 *
 * A canary URL is planted only where bots look (robots.txt, hidden anchors,
 * HTML comments, headers). No human-facing link points here, so any request is
 * by definition automated — we ingest a canary event (which fires the `canary`
 * signal and files a dossier), then answer with an ordinary 404 so the bot
 * learns nothing.
 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ key: string }> }) {
  const { key } = await ctx.params;
  const def = CANARY_IDS[key];
  if (!def) return new NextResponse(notFoundBody(), { status: 404, headers: HEADERS });

  try {
    const store = await getStore();
    await ingestEvent(store, req.headers, {
      slug: null,
      type: 'visit',
      data: {
        channel: 'canary',
        page: `/c/${key}`,
        referer: req.headers.get('referer') ?? undefined,
      },
      canaryKey: def.token,
    });
  } catch {
    // Even if ingestion fails, never reveal anything.
  }

  return new NextResponse(notFoundBody(), { status: 404, headers: HEADERS });
}
