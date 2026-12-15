import { NextResponse, type NextRequest } from 'next/server';
import { guardMutation } from '@/lib/api-guard';
import { simulateSchema } from '@/lib/schemas';
import { SCENARIOS, runScenario } from '@/lib/simulator';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      scenarios: SCENARIOS.map((s) => ({
        id: s.id,
        name: s.name,
        emoji: s.emoji,
        summary: s.summary,
        expectedRisk: s.expectedRisk,
        platform: s.platform,
      })),
    },
    { headers: NO_STORE },
  );
}

export async function POST(req: NextRequest) {
  const blocked = await guardMutation(req, { rateKey: 'simulate', limit: 40, windowMs: 60_000 });
  if (blocked) return blocked;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON' }, { status: 400, headers: NO_STORE });
  }
  const parsed = simulateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: 'Unknown scenario' }, { status: 400, headers: NO_STORE });
  }

  const store = await getStore();
  const result = await runScenario(store, parsed.data.scenario);
  if (!result) {
    return NextResponse.json({ ok: false, error: 'Unknown scenario' }, { status: 404, headers: NO_STORE });
  }

  const last = result.results[result.results.length - 1];
  return NextResponse.json(
    {
      ok: true,
      scenario: result.scenario.id,
      dossierId: last?.dossier.id,
      riskScore: last?.dossier.riskScore,
      riskLevel: last?.dossier.riskLevel,
      signals: last?.dossier.signals.map((s) => s.id) ?? [],
      events: result.results.length,
    },
    { headers: NO_STORE },
  );
}
