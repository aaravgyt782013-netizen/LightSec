import { SimulatorClient } from '@/components/app/simulator-client';
import { getDashboardData } from '@/lib/dashboard';
import { SCENARIOS } from '@/lib/simulator';
import type { ScenarioSummary } from '@/lib/simulator-types';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Simulator' };

function delayLabel(ms: number): string {
  if (ms <= 0) return 'instant submit';
  if (ms < 2000) return `submits in ${(ms / 1000).toFixed(1)}s`;
  return `hesitates ${Math.round(ms / 1000)}s then submits`;
}

export default async function SimulatorPage() {
  const store = await getStore();
  const data = await getDashboardData(store, { dossierLimit: 120, eventLimit: 0 });

  const scenarios: ScenarioSummary[] = SCENARIOS.map((s) => ({
    id: s.id,
    name: s.name,
    emoji: s.emoji,
    summary: s.summary,
    expectedRisk: s.expectedRisk,
    platform: s.platform,
    events: s.steps.length + (s.submit ? 1 : 0),
    steps: [
      ...s.steps.filter((st) => st.type !== 'visit').map((st) => st.type as string),
      ...(s.submit ? [s.submit.directPost ? 'direct-post' : 'submit'] : []),
    ],
    delayLabel: delayLabel(s.delayMs),
  }));

  const recent = data.dossiers.slice(0, 8);

  return <SimulatorClient scenarios={scenarios} recent={recent} now={data.now} />;
}
