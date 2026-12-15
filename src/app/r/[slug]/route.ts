import { NextResponse, type NextRequest } from 'next/server';
import { powChallengeId, renderHoneypot } from '@/lib/honeypot';
import { CSP } from '@/lib/security';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(_req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  if (!slug || !/^[a-zA-Z0-9_-]{2,64}$/.test(slug)) {
    return new NextResponse('Not found', { status: 404 });
  }

  const store = await getStore();
  const trap = await store.getTrapBySlug(slug);
  if (!trap) {
    return new NextResponse(notFoundPage(), {
      status: 404,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
    });
  }

  if (!trap.active) {
    return new NextResponse(pausedPage(), {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const html = renderHoneypot(trap, {
    challenge: trap.captcha ? { id: powChallengeId(trap.slug), difficulty: 4 } : undefined,
  });
  return new NextResponse(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
      'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet',
      'Referrer-Policy': 'no-referrer-when-downgrade',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Content-Security-Policy': CSP.honeypot,
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'X-LightSec-Canary': '/api/canary?k=header',
    },
  });
}

function notFoundPage(): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Not found</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#0b1220;color:#e2e8f0}main{text-align:center;padding:32px}h1{font-size:22px;margin:0 0 8px}p{color:#94a3b8;font-size:14px;margin:0}</style></head><body><main><h1>This link is no longer active</h1><p>The page you are looking for does not exist.</p></main></body></html>`;
}

function pausedPage(): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Unavailable</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#f5f7fb;color:#0f172a}main{text-align:center;padding:32px}h1{font-size:22px;margin:0 0 8px}p{color:#64748b;font-size:14px;margin:0}</style></head><body><main><h1>Temporarily unavailable</h1><p>Please try again later.</p></main></body></html>`;
}
