import { NextResponse, type NextRequest } from 'next/server';
import { guardMutation } from '@/lib/api-guard';
import { recordAudit } from '@/lib/audit';
import { updateTrapSchema } from '@/lib/schemas';
import { clientIp } from '@/lib/security';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const blocked = await guardMutation(req, { rateKey: 'traps:update', limit: 40, windowMs: 60_000 });
  if (blocked) return blocked;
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
  if (typeof parsed.data.decoyIdentity === 'string' && parsed.data.decoyIdentity.trim()) trap.decoyIdentity = parsed.data.decoyIdentity.trim().slice(0, 64);
  if (typeof parsed.data.decoyEmail === 'string' && parsed.data.decoyEmail.trim()) trap.decoyEmail = parsed.data.decoyEmail.trim().slice(0, 80);
  if (typeof parsed.data.note === 'string') trap.note = parsed.data.note.trim().slice(0, 160) || undefined;
  if (typeof parsed.data.captcha === 'boolean') trap.captcha = parsed.data.captcha;

  await store.saveTrap(trap);
  await recordAudit(store, {
    action: 'trap.update',
    ip: clientIp(req.headers),
    detail: `Updated trap “${trap.label}” (${Object.keys(parsed.data).join(', ') || 'no changes'})`,
    meta: { trapId: trap.id, active: trap.active, captcha: Boolean(trap.captcha) },
  });
  return NextResponse.json({ ok: true, trap }, { headers: NO_STORE });
}

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const blocked = await guardMutation(req, { rateKey: 'traps:delete', limit: 20, windowMs: 60_000 });
  if (blocked) return blocked;
  const { id } = await ctx.params;
  const store = await getStore();
  const trap = await store.getTrap(id);
  if (!trap) return NextResponse.json({ ok: false, error: 'Trap not found' }, { status: 404, headers: NO_STORE });
  await store.deleteTrap(id);
  await recordAudit(store, {
    action: 'trap.delete',
    ip: clientIp(req.headers),
    detail: `Deleted trap “${trap.label}” (/r/${trap.slug})`,
    meta: { trapId: trap.id, slug: trap.slug },
  });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
