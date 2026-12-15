import { NextResponse, type NextRequest } from 'next/server';
import { guardMutation } from '@/lib/api-guard';
import { recordAudit } from '@/lib/audit';
import { getDashboardData } from '@/lib/dashboard';
import { createTrapSchema } from '@/lib/schemas';
import { clientIp } from '@/lib/security';
import { getStore } from '@/lib/store';
import { createTrap } from '@/lib/traps';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET() {
  const store = await getStore();
  const data = await getDashboardData(store, { dossierLimit: 200, eventLimit: 0 });
  return NextResponse.json({ ok: true, traps: data.traps, storage: data.storage }, { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  const blocked = await guardMutation(req, { rateKey: 'traps:create', limit: 12, windowMs: 60_000 });
  if (blocked) return blocked;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON' }, { status: 400, headers: NO_STORE });
  }

  const parsed = createTrapSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: 'Invalid trap definition' }, { status: 400, headers: NO_STORE });
  }

  const store = await getStore();
  const { trap, error } = await createTrap(store, parsed.data);
  if (error || !trap) {
    return NextResponse.json({ ok: false, error: error ?? 'Could not create trap' }, { status: 400, headers: NO_STORE });
  }

  await recordAudit(store, {
    action: 'trap.create',
    ip: clientIp(req.headers),
    detail: `Created ${trap.platform} trap “${trap.label}” (/r/${trap.slug})${trap.captcha ? ' with PoW challenge' : ''}`,
    meta: { trapId: trap.id, slug: trap.slug },
  });
  return NextResponse.json({ ok: true, trap }, { status: 201, headers: NO_STORE });
}
