import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { authEnabled, authMethods, base32Encode, totpSecret, totpUri } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * TOTP helper for the owner (dashboard-authenticated; the proxy protects this
 * route). Returns the current otpauth:// URI when LIGHTSEC_TOTP_SECRET is set,
 * or a freshly generated secret to paste into Vercel if it is not.
 *
 * Knowing the secret does not help an attacker who cannot reach the dashboard:
 * this endpoint sits behind the session cookie like every other /api route.
 */
export async function GET() {
  const locked = authEnabled();
  const configured = authMethods().totp;
  if (configured) {
    return NextResponse.json(
      { ok: true, configured: true, uri: totpUri(), secret: totpSecret() },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }
  const suggested = base32Encode(randomBytes(20));
  return NextResponse.json(
    {
      ok: true,
      configured: false,
      locked,
      secret: suggested,
      uri: `otpauth://totp/${encodeURIComponent('LightSec dashboard')}?secret=${suggested}&issuer=LightSec&algorithm=SHA1&digits=6&period=30`,
      instructions:
        'Add LIGHTSEC_TOTP_SECRET with this value in your host environment variables, redeploy, then scan the QR or paste the secret into your authenticator app.',
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
