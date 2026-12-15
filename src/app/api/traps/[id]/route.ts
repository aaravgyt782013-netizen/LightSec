import { NextResponse, type NextRequest } from 'next/server';
import { updateTrapSchema } from '@/lib/schemas';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const store = await getStore();
  const trap = await store.getTrap(id);
  if (!trap) return NextResponse.json({ ok: false, error: 'Trap not found' }, { status: 404, headers: NO_STORE });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON' }, { status: 400, headers: NO_STORE });
  }
  const parsed = updateTrapSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Invalid update' }, { status: 400, headers: NO_STORE });

  if (typeof parsed.data.active === 'boolean') trap.active = parsed.data.active;
  if (typeof parsed.data.label === 'string' && parsed.data.label.trim()) trap.label = parsed.data.label.trim().slice(0, 60);

  await store.saveTrap(trap);
  return NextResponse.json({ ok: true, trap }, { headers: NO_STORE });
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const store = await getStore();
  const trap = await store.getTrap(id);
  if (!trap) return NextResponse.json({ ok: false, error: 'Trap not found' }, { status: 404, headers: NO_STORE });
  await store.deleteTrap(id);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
