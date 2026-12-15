import { NextResponse, type NextRequest } from 'next/server';
import { getDashboardData } from '@/lib/dashboard';
import { requestIp } from '@/lib/intel';
import { allow } from '@/lib/ratelimit';
import { createTrapSchema } from '@/lib/schemas';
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
  const ip = requestIp(req.headers);
  if (!allow(`traps:create:${ip}`, 12, 60_000)) {
    return NextResponse.json({ ok: false, error: 'Too many traps created — wait a minute.' }, { status: 429, headers: NO_STORE });
  }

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

  return NextResponse.json({ ok: true, trap }, { status: 201, headers: NO_STORE });
}
