import { headers } from 'next/headers';
import { TrapsClient } from '@/components/app/traps-client';
import { listTrapsWithStats } from '@/lib/dashboard';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return { title: 'Traps' };
}

async function resolveOrigin(): Promise<string> {
  if (process.env.APP_ORIGIN) return process.env.APP_ORIGIN.replace(/\/$/, '');
  const h = await headers();
  const host = h.get('x-forwarded-host') || h.get('host') || 'localhost:3000';
  const proto = h.get('x-forwarded-proto') || (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');
  return `${proto}://${host}`;
}

export default async function TrapsPage() {
  const store = await getStore();
  const [traps, origin] = await Promise.all([listTrapsWithStats(store), resolveOrigin()]);
  return <TrapsClient initialTraps={traps} origin={origin} />;
}
