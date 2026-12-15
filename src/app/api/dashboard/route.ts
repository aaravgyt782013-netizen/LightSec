import { NextResponse } from 'next/server';
import { getDashboardData } from '@/lib/dashboard';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const store = await getStore();
  const data = await getDashboardData(store, { dossierLimit: 250, eventLimit: 60 });
  return NextResponse.json({ ok: true, ...data }, { headers: { 'Cache-Control': 'no-store' } });
}
