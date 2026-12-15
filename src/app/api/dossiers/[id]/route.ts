import { NextResponse, type NextRequest } from 'next/server';
import { guardMutation } from '@/lib/api-guard';
import { recordAudit } from '@/lib/audit';
import { clientIp } from '@/lib/security';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const blocked = await guardMutation(req, { rateKey: 'dossiers:delete', limit: 40, windowMs: 60_000 });
  if (blocked) return blocked;
  const { id } = await ctx.params;
  const store = await getStore();
  const dossier = await store.getDossier(id);
  if (!dossier) return NextResponse.json({ ok: false, error: 'Dossier not found' }, { status: 404, headers: NO_STORE });
  await store.deleteDossier(id);
  await recordAudit(store, { action: 'dossier.delete', ip: clientIp(req.headers), detail: `Deleted dossier ${id} (${dossier.ip})`, meta: { dossierId: id } });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
