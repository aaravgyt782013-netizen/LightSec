'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowUpRight, Bot, Check, Loader2, Play, Skull, Sparkles, Terminal, Zap } from 'lucide-react';
import { AutoRefresh, RefreshButton } from '@/components/app/auto-refresh';
import { PlatformIcon, RiskDot } from '@/components/platform-icon';
import { RiskBadge } from '@/components/ui/risk-badge';
import type { ScenarioSummary } from '@/lib/simulator-types';
import type { Dossier } from '@/lib/types';
import { cn, flagEmoji, formatRelative } from '@/lib/utils';

interface RunResult {
  scenario: string;
  name: string;
  emoji: string;
  dossierId: string;
  riskScore: number;
  riskLevel: Dossier['riskLevel'];
  signals: string[];
  events: number;
}

export function SimulatorClient({
  scenarios,
  recent,
  now,
}: {
  scenarios: ScenarioSummary[];
  recent: Dossier[];
  now: number;
}) {
  const router = useRouter();
  const [running, setRunning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<RunResult[]>([]);

  async function run(id: string) {
    setRunning(id);
    setError(null);
    try {
      const res = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenario: id }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string; dossierId?: string; riskScore?: number; riskLevel?: Dossier['riskLevel']; signals?: string[]; events?: number };
      if (!res.ok || !json.ok || !json.dossierId) throw new Error(json.error || 'Simulation failed');
      const meta = scenarios.find((s) => s.id === id);
      setResults((prev) => [
        {
          scenario: id,
          name: meta?.name ?? id,
          emoji: meta?.emoji ?? '🤖',
          dossierId: json.dossierId!,
          riskScore: json.riskScore ?? 0,
          riskLevel: json.riskLevel ?? 'low',
          signals: json.signals ?? [],
          events: json.events ?? 0,
        },
        ...prev.filter((r) => r.scenario !== id),
      ]);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simulation failed');
    } finally {
      setRunning(null);
    }
  }

  async function runAll() {
    for (const s of scenarios) {
      await run(s.id);
    }
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <AutoRefresh intervalMs={12000} enabled={running === null} />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow flex items-center gap-2">
            <Skull className="h-3.5 w-3.5 text-danger" />
            Attack range
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Stealer simulator</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-mist-400">
            Fire realistic attacker profiles at your own traps without touching a real network. Each scenario runs
            through the exact same ingest pipeline as a live visitor — so the dossier you see is the dossier you would get.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <RefreshButton />
          <button type="button" onClick={runAll} disabled={running !== null} className="btn btn-primary btn-sm">
            {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            Run all scenarios
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-xs text-[#ffb3c1]">{error}</div>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {scenarios.map((s) => {
          const busy = running === s.id;
          const result = results.find((r) => r.scenario === s.id);
          return (
            <div key={s.id} className="panel panel-hover flex flex-col overflow-hidden">
              <div className="flex items-start justify-between gap-3 p-5 pb-3">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-ink-600 bg-ink-950/70 text-xl">{s.emoji}</span>
                  <div>
                    <h2 className="text-[1.02rem] font-semibold text-mist-100">{s.name}</h2>
                    <div className="mt-1 flex items-center gap-2">
                      <PlatformIcon platform={s.platform} size={18} />
                      <span className="font-mono text-[10px] uppercase tracking-wider text-mist-400">expected</span>
                      <RiskBadge level={s.expectedRisk} size="sm" />
                    </div>
                  </div>
                </div>
              </div>

              <p className="px-5 text-sm leading-relaxed text-mist-400">{s.summary}</p>

              <div className="mt-4 flex flex-wrap gap-1.5 px-5">
                {s.steps.length > 0 ? (
                  s.steps.map((st, i) => (
                    <span key={i} className="chip">{st}</span>
                  ))
                ) : (
                  <span className="chip">single direct POST</span>
                )}
              </div>

              <div className="mt-auto flex items-center justify-between gap-3 border-t border-ink-700/70 bg-ink-950/30 px-5 py-3.5">
                <div className="min-w-0">
                  {result ? (
                    <div className="flex items-center gap-2 text-xs">
                      <Check className="h-3.5 w-3.5 shrink-0 text-ok" />
                      <span className="text-mist-300">Filed as</span>
                      <span className="font-mono text-mist-100">{result.riskScore}/100</span>
                    </div>
                  ) : (
                    <span className="font-mono text-[11px] text-mist-400">{s.events} events · {s.delayLabel}</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {result && (
                    <Link href={`/app/dossiers/${result.dossierId}`} className="btn btn-ghost btn-sm">
                      Open dossier
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                  <button type="button" onClick={() => run(s.id)} disabled={running !== null} className="btn btn-primary btn-sm">
                    {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                    {busy ? 'Running…' : 'Run scenario'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        {/* Terminal */}
        <section className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-ink-700/80 px-4 py-3">
            <h2 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-mist-300">
              <Terminal className="h-3.5 w-3.5 text-signal" />
              pipeline.log
            </h2>
            <span className="font-mono text-[10px] text-mist-400">{results.length} runs this session</span>
          </div>
          <div className="h-[260px] overflow-y-auto bg-ink-950/80 p-4 font-mono text-[11px] leading-relaxed">
            {results.length === 0 ? (
              <div className="text-mist-400">
                <div className="text-signal">$ lightsec simulate --help</div>
                <div className="mt-1">Pick a scenario above. Each one replays through the real ingest pipeline.</div>
                <div className="mt-1 text-mist-400/70">Tip: run “Run all scenarios” to populate the dashboard with a full attacker mix.</div>
              </div>
            ) : (
              results.map((r, idx) => (
                <div key={`${r.scenario}-${idx}`} className="border-b border-ink-800/70 py-2 last:border-0">
                  <div>
                    <span className="text-signal">$</span> <span className="text-mist-200">lightsec simulate {r.scenario}</span>
                  </div>
                  <div className="mt-0.5 text-mist-400">
                    {r.emoji} {r.name} → <span className="text-mist-200">{r.events} events ingested</span> → dossier{' '}
                    <Link href={`/app/dossiers/${r.dossierId}`} className="text-cyan-glow hover:underline">{r.dossierId}</Link>
                  </div>
                  <div className="mt-0.5 text-mist-400">
                    risk <span className="text-mist-100">{r.riskScore}/100</span> · signals:{' '}
                    <span className="text-mist-300">{r.signals.slice(0, 6).join(', ')}{r.signals.length > 6 ? ` +${r.signals.length - 6}` : ''}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Recent captures */}
        <section className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-ink-700/80 px-4 py-3.5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-mist-100">
              <Bot className="h-4 w-4 text-cyan-glow" />
              Recent captures
            </h2>
            <Link href="/app/dossiers" className="inline-flex items-center gap-1 text-xs text-signal hover:text-mist-100">
              All dossiers <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-ink-800">
            {recent.length === 0 && <div className="px-4 py-8 text-center text-xs text-mist-400">Nothing captured yet.</div>}
            {recent.map((d) => (
              <Link key={d.id} href={`/app/dossiers/${d.id}`} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-ink-800/50">
                <RiskDot level={d.riskLevel} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-mono text-xs text-mist-100">{d.ip}</span>
                    {d.meta?.simulated === true && <span className="rounded border border-ink-600 px-1 py-px text-[9px] uppercase tracking-wider text-mist-400">sim</span>}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-mist-400">
                    {flagEmoji(d.geo.countryCode)} {d.geo.city ?? d.geo.country ?? 'Unknown'} · {d.signals[0]?.label ?? 'no signals'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-xs" style={{ color: d.riskLevel === 'critical' ? '#f43f5e' : d.riskLevel === 'high' ? '#fb923c' : d.riskLevel === 'medium' ? '#fbbf24' : '#34d399' }}>{d.riskScore}</div>
                  <div className="mt-0.5 text-[10px] text-mist-400">{formatRelative(d.createdAt, now)}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <div className="mt-4 flex items-start gap-3 rounded-2xl border border-ink-700 bg-ink-900/50 p-4 text-xs leading-relaxed text-mist-400">
        <Zap className="mt-0.5 h-4 w-4 shrink-0 text-signal" />
        <span>
          <span className="font-semibold text-mist-200">How this works:</span> the simulator uses the same{' '}
          <code className="rounded bg-ink-800 px-1 py-px font-mono text-[11px] text-mist-200">POST /api/ingest</code> pipeline as a real
          trap visit, but supplies synthetic IP, geolocation and browser fingerprints. It never contacts any external
          service, and simulated dossiers are tagged so you can clear them any time.
        </span>
      </div>
    </div>
  );
}
