import { headers } from 'next/headers';
import { SecurityClient } from '@/components/app/security-client';
import { listAudit } from '@/lib/audit';
import { AUTH_COOKIE, authEnabled, authMethods, verifySession } from '@/lib/auth';
import { getDashboardData } from '@/lib/dashboard';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Security center' };

async function resolveOrigin(): Promise<string> {
  if (process.env.APP_ORIGIN) return process.env.APP_ORIGIN.replace(/\/$/, '');
  const h = await headers();
  const host = h.get('x-forwarded-host') || h.get('host') || 'localhost:3000';
  const proto = h.get('x-forwarded-proto') || (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');
  return `${proto}://${host}`;
}

export default async function SecurityPage() {
  const store = await getStore();
  const [data, audit, origin] = await Promise.all([
    getDashboardData(store, { dossierLimit: 400, eventLimit: 0 }),
    listAudit(store, 120),
    resolveOrigin(),
  ]);

  // Session expiry is displayed — read it from the cookie (server-side, verified).
  const h = await headers();
  const cookieHeader = h.get('cookie') ?? '';
  const match = cookieHeader.split(';').map((s) => s.trim()).find((s) => s.startsWith(`${AUTH_COOKIE}=`));
  const token = match ? decodeURIComponent(match.slice(AUTH_COOKIE.length + 1)) : null;
  const session = verifySession(token);

  const vault = data.vault ?? { active: false, encryptedCount: 0, plaintextCount: 0 };

  return (
    <SecurityClient
      locked={authEnabled()}
      totpEnabled={authEnabled() && authMethods().totp}
      storage={store.kind}
      vault={vault}
      audit={audit}
      canaries={data.canaries ?? []}
      origin={origin}
      now={Date.now()}
      sessionExpiresAt={session?.expiresAt ?? null}
    />
  );
}
