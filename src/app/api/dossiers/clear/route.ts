import { NextResponse, type NextRequest } from 'next/server';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function POST(req: NextRequest) {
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
  return NextResponse.json({ ok: true, removed }, { headers: NO_STORE });
}
