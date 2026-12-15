import { NextResponse, type NextRequest } from 'next/server';
import { recordAudit } from '@/lib/audit';
import { authEnabled, authSecret } from '@/lib/auth';
import { clientIp } from '@/lib/security';
import { buildMagicLink, buildSetupLink } from '@/lib/setup-links';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function originOf(req: NextRequest): string {
  if (process.env.APP_ORIGIN) return process.env.APP_ORIGIN.replace(/\/$/, '');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || req.nextUrl.host;
  const proto = req.headers.get('x-forwarded-proto') || (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');
  return `${proto}://${host}`;
}

/**
 * Mints fresh one-time links for the owner (dashboard-authenticated via the
 * proxy). These are the emergency door: they are signed from the server's own
 * environment, so they unlock the dashboard even when the password form is
 * inconvenient (and they are the recommended way to sign in on a new device).
 */
export async function GET(req: NextRequest) {
  const origin = originOf(req);
  const magic = buildMagicLink(origin);
  const setup = buildSetupLink(origin);
  try {
    const store = await getStore();
    await recordAudit(store, { action: 'auth.setup_magic_link', ip: clientIp(req.headers), detail: 'One-time sign-in links generated' });
  } catch {
    // ignore
  }
  return NextResponse.json(
    {
      ok: true,
      locked: authEnabled(),
      keySource: process.env.LIGHTSEC_SETUP_KEY ? 'LIGHTSEC_SETUP_KEY' : authSecret() ? 'session secret' : 'built-in default (no password set)',
      magic: { url: magic.url, expiresAt: magic.expiresAt, ttlMinutes: magic.ttlMinutes },
      setup: { url: setup.url, expiresAt: setup.expiresAt, ttlMinutes: setup.ttlMinutes },
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
