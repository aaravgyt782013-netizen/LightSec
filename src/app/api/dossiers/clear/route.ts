import { NextResponse, type NextRequest } from 'next/server';
import { guardMutation } from '@/lib/api-guard';
import { recordAudit } from '@/lib/audit';
import { clientIp } from '@/lib/security';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function POST(req: NextRequest) {
  const blocked = await guardMutation(req, { rateKey: 'dossiers:clear', limit: 10, windowMs: 60_000 });
  if (blocked) return blocked;
  let body: { onlySimulated?: boolean; confirm?: string } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    // empty body = clear simulated only
  }
  const onlySimulated = body.onlySimulated !== false;
  if (!onlySimulated && body.confirm !== 'CLEAR') {
    return NextResponse.json(
      { ok: false, error: 'Sending { "onlySimulated": false, "confirm": "CLEAR" } wipes every dossier.' },
      { status: 400, headers: NO_STORE },
    );
  }
  const store = await getStore();
  const removed = await store.clearDossiers(onlySimulated);
  await recordAudit(store, {
    action: 'dossiers.clear',
    ip: clientIp(req.headers),
    detail: `Cleared ${removed} dossier${removed === 1 ? '' : 's'} (${onlySimulated ? 'simulated only' : 'ALL'})`,
  });
  return NextResponse.json({ ok: true, removed }, { headers: NO_STORE });
}
