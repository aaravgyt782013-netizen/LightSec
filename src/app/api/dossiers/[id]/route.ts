import { NextResponse, type NextRequest } from 'next/server';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const store = await getStore();
  const dossier = await store.getDossier(id);
  if (!dossier) return NextResponse.json({ ok: false, error: 'Dossier not found' }, { status: 404, headers: NO_STORE });
  await store.deleteDossier(id);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
