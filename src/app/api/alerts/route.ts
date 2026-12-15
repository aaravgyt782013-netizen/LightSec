import { NextResponse, type NextRequest } from 'next/server';
import { alertConfigSchema } from '@/lib/schemas';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET() {
  const store = await getStore();
  const [config, alerts] = await Promise.all([store.getAlertConfig(), store.listAlerts(30)]);
  return NextResponse.json({ ok: true, config, alerts }, { headers: NO_STORE });
}

export async function PUT(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON' }, { status: 400, headers: NO_STORE });
  }
  const parsed = alertConfigSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: 'Invalid alert settings' }, { status: 400, headers: NO_STORE });
  }

  const store = await getStore();
  const current = await store.getAlertConfig();
  const next = {
    enabled: parsed.data.enabled ?? current.enabled ?? true,
    minRisk: parsed.data.minRisk ?? current.minRisk ?? 55,
    webhookUrl: parsed.data.webhookUrl !== undefined ? parsed.data.webhookUrl || undefined : current.webhookUrl,
  };
  await store.setAlertConfig(next);
  return NextResponse.json({ ok: true, config: next }, { headers: NO_STORE });
}
