'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  FileText,
  Globe2,
  Link2,
  Radio,
  ShieldAlert,
  Skull,
  Target,
  Zap,
} from 'lucide-react';
import { AutoRefresh, LiveBadge, RefreshButton } from '@/components/app/auto-refresh';
import { PlatformIcon, RiskDot } from '@/components/platform-icon';
import { StackedBar, dnaSegmentsFromDossiers } from '@/components/dna-bench';
import { RiskBadge } from '@/components/ui/risk-badge';
import { StatCard } from '@/components/stat-card';
import { ThreatDna } from '@/components/threat-dna';
import { ThreatMap, mapPointsFromDossiers } from '@/components/threat-map';
import { describeEvent } from '@/lib/pipeline';
import { RISK_META } from '@/lib/signals';
import type { DashboardData } from '@/lib/types';
import { cn, flagEmoji, formatNumber, formatRelative, truncate } from '@/lib/utils';

const SIGNAL_LABEL: Record<string, string> = {
  visit: 'Trap opened',
  submit: 'Credentials submitted',
  mousemove: 'Pointer activity',
  click: 'Click',
  heartbeat: 'Heartbeat',
  leave: 'Left trap',
  trap: 'Honeytoken tripped',
};

export function OverviewClient({ data }: { data: DashboardData }) {
  const router = useRouter();
  const { stats, traps, dossiers, recentEvents, now } = data;
  const [selected, setSelected] = useState<string | null>(null);

  const points = useMemo(() => mapPointsFromDossiers(dossiers), [dossiers]);
  const dnaMix = useMemo(() => dnaSegmentsFromDossiers(dossiers), [dossiers]);
  const dnaTotal = dnaMix.reduce((s, d) => s + d.weight, 0) || 1;
  const recentDossiers = dossiers.slice(0, 7);
  const maxDaily = Math.max(1, ...stats.daily.map((d) => Math.max(d.dossiers, d.submissions, d.visits)));
  const simulatedCount = dossiers.filter((d) => d.meta?.simulated === true).length;

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <AutoRefresh intervalMs={9000} />

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow flex items-center gap-2">
            <Radio className="h-3.5 w-3.5 text-signal" />
            Command center
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Threat overview</h1>
          <p className="mt-1.5 max-w-xl text-sm text-mist-400">
            Every hit on your decoy traps, fingerprinted in real time. The map plots where the last{' '}
            {formatNumber(dossiers.length)} dossiers came from.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <LiveBadge enabled />
          <RefreshButton />
          <Link href="/app/simulator" className="btn btn-ghost btn-sm">
            <Skull className="h-3.5 w-3.5 text-danger" />
            Run simulator
          </Link>
        </div>
      </div>

      {dossiers.length === 0 && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-signal/25 bg-signal/[0.05] px-4 py-3.5">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-signal/15 text-signal">
              <Zap className="h-4 w-4" />
            </span>
            <div>
              <div className="text-sm font-semibold text-mist-100">Your trap network is live — and quiet.</div>
              <div className="text-xs text-mist-400">
                Run the stealer simulator to watch a dossier build itself, or share a trap link from the Traps page.
              </div>
            </div>
          </div>
          <Link href="/app/simulator" className="btn btn-primary btn-sm">
            <Skull className="h-3.5 w-3.5" />
            Catch a simulated stealer
          </Link>
        </div>
      )}

      {/* Stats */}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Dossiers collected"
          value={formatNumber(stats.totalDossiers)}
          hint={
            <span className="inline-flex items-center gap-1.5">
              <span className="text-signal">+{stats.dossiers24h}</span> in the last 24h
              {simulatedCount > 0 && <span className="text-mist-400">· {simulatedCount} simulated</span>}
            </span>
          }
          icon={<FileText className="h-4 w-4" />}
          accent="#b8f03d"
        />
        <StatCard
          label="High-risk attackers"
          value={formatNumber(stats.highRiskDossiers)}
          hint={
            <span>
              {stats.totalDossiers ? Math.round((stats.highRiskDossiers / stats.totalDossiers) * 100) : 0}% of all dossiers scored 55+
            </span>
          }
          icon={<ShieldAlert className="h-4 w-4" />}
          accent="#f43f5e"
        />
        <StatCard
          label="Decoy secrets captured"
          value={formatNumber(stats.totalSubmissions)}
          hint="Real passwords stolen: 0"
          icon={<Target className="h-4 w-4" />}
          accent="#3dd6f5"
        />
        <StatCard
          label="Active traps"
          value={formatNumber(stats.activeTraps)}
          hint={`${formatNumber(stats.totalEvents)} events logged · avg risk ${stats.avgRisk}`}
          icon={<Link2 className="h-4 w-4" />}
          accent="#b388ff"
        />
      </div>

      {/* Map + intel column */}
      <div className="mt-4 grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <section className="panel overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-700/80 px-4 py-3.5">
            <div className="flex items-center gap-2">
              <Globe2 className="h-4 w-4 text-cyan-glow" />
              <h2 className="text-sm font-semibold text-mist-100">Attacker geography</h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-mist-400">{points.length} plotted</span>
              <span className="chip">{stats.uniqueAttackers} unique IPs</span>
            </div>
          </div>
          <div className="relative p-2 sm:p-3">
            {points.length === 0 ? (
              <div className="flex h-[300px] flex-col items-center justify-center gap-3 text-center sm:h-[420px]">
                <div className="relative flex h-16 w-16 items-center justify-center rounded-full border border-ink-600 bg-ink-900">
                  <span className="absolute inset-0 animate-ping-slow rounded-full border border-signal/40" />
                  <Globe2 className="h-6 w-6 text-mist-400" />
                </div>
                <div className="text-sm font-medium text-mist-200">Radar is quiet</div>
                <p className="max-w-xs text-xs text-mist-400">
                  No geolocated attackers yet. Run the simulator to see a stealer land on the map.
                </p>
              </div>
            ) : (
              <ThreatMap
                points={points}
                selectedId={selected}
                onSelect={(id) => {
                  setSelected(id);
                  router.push(`/app/dossiers/${id}`);
                }}
              />
            )}
          </div>
          <div className="grid grid-cols-2 gap-px border-t border-ink-700/80 bg-ink-700/60 sm:grid-cols-3">
            {stats.topCountries.slice(0, 3).map((c) => (
              <div key={c.countryCode || c.country} className="flex items-center justify-between gap-2 bg-ink-900/70 px-4 py-2.5">
                <span className="flex min-w-0 items-center gap-2 text-xs text-mist-200">
                  <span className="text-sm">{flagEmoji(c.countryCode)}</span>
                  <span className="truncate">{c.country}</span>
                </span>
                <span className="font-mono text-xs text-mist-400">{c.count}</span>
              </div>
            ))}
            {stats.topCountries.length === 0 && (
              <div className="col-span-full bg-ink-900/70 px-4 py-2.5 text-xs text-mist-400">No country data yet</div>
            )}
          </div>
        </section>

        <div className="grid gap-4">
          {/* Threat DNA mix */}
          <section className="panel p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-signal" />
                <h2 className="text-sm font-semibold text-mist-100">Threat DNA mix</h2>
              </div>
              <span className="font-mono text-[11px] text-mist-400">all dossiers</span>
            </div>
            <StackedBar dna={dnaMix} height={12} className="mt-4" />
            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2">
              {dnaMix.slice(0, 8).map((seg) => (
                <div key={seg.label} className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-1.5 text-xs text-mist-300">
                    <span className="h-2 w-2 shrink-0 rounded-[3px]" style={{ background: seg.color }} />
                    <span className="truncate">{seg.label}</span>
                  </span>
                  <span className="font-mono text-[11px] text-mist-400">{Math.round((seg.weight / dnaTotal) * 100)}%</span>
                </div>
              ))}
            </div>
          </section>

          {/* Top signals */}
          <section className="panel p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-danger" />
                <h2 className="text-sm font-semibold text-mist-100">Most-triggered signals</h2>
              </div>
            </div>
            <div className="mt-3 space-y-2.5">
              {stats.topSignals.length === 0 && <div className="text-xs text-mist-400">No signals triggered yet.</div>}
              {stats.topSignals.map((sig) => {
                const max = Math.max(1, stats.topSignals[0].count);
                return (
                  <div key={sig.id}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs text-mist-200">{sig.label}</span>
                      <span className="font-mono text-[11px] text-mist-400">{sig.count}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-signal-dim to-signal"
                        style={{ width: `${Math.max(8, Math.round((sig.count / max) * 100))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* Dossiers + activity */}
      <div className="mt-4 grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <section className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-ink-700/80 px-4 py-3.5">
            <h2 className="text-sm font-semibold text-mist-100">Latest dossiers</h2>
            <Link href="/app/dossiers" className="inline-flex items-center gap-1 text-xs text-signal transition-colors hover:text-mist-100">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {recentDossiers.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-mist-400">No dossiers yet. Traps are armed and waiting.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Attacker</th>
                    <th>Trap</th>
                    <th>Risk</th>
                    <th>DNA</th>
                    <th className="hidden sm:table-cell">When</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {recentDossiers.map((d) => (
                    <tr key={d.id} className="cursor-pointer" onClick={() => router.push(`/app/dossiers/${d.id}`)}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <RiskDot level={d.riskLevel} />
                          <div className="min-w-0">
                            <div className="font-mono text-xs text-mist-100">{d.ip}</div>
                            <div className="flex items-center gap-1 text-[11px] text-mist-400">
                              <span>{flagEmoji(d.geo.countryCode)}</span>
                              <span className="truncate">{d.geo.city ? `${d.geo.city}, ${d.geo.countryCode ?? ''}` : d.geo.country ?? 'Unknown'}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <PlatformIcon platform={d.platform ?? 'generic'} size={22} />
                          <span className="truncate text-xs text-mist-200">{truncate(d.trapLabel ?? d.trapSlug ?? 'untracked', 20)}</span>
                        </div>
                      </td>
                      <td>
                        <RiskBadge level={d.riskLevel} score={d.riskScore} size="sm" />
                      </td>
                      <td className="w-[90px] min-w-[80px]">
                        <ThreatDna dna={d.dna} height={7} />
                      </td>
                      <td className="hidden whitespace-nowrap text-xs text-mist-400 sm:table-cell">{formatRelative(d.createdAt, now)}</td>
                      <td className="text-right">
                        <ArrowUpRight className="ml-auto h-3.5 w-3.5 text-mist-400" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="grid gap-4">
          {/* 14-day sparkline */}
          <section className="panel p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-mist-100">Last 14 days</h2>
              <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-wider text-mist-400">
                <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-3 rounded-sm bg-signal" /> dossiers</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-3 rounded-sm bg-cyan-glow" /> submits</span>
              </div>
            </div>
            <div className="mt-4 flex h-24 items-end gap-1.5">
              {stats.daily.map((d) => (
                <div key={d.day} className="group relative flex h-full flex-1 items-end justify-center gap-[3px]" title={`${d.day} · ${d.dossiers} dossiers · ${d.submissions} submits`}>
                  <div
                    className="w-[42%] rounded-t-[3px] bg-signal/80 transition-colors group-hover:bg-signal"
                    style={{ height: `${Math.max(3, (d.dossiers / maxDaily) * 100)}%` }}
                  />
                  <div
                    className="w-[42%] rounded-t-[3px] bg-cyan-glow/70 transition-colors group-hover:bg-cyan-glow"
                    style={{ height: `${Math.max(3, (d.submissions / maxDaily) * 100)}%` }}
                  />
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between font-mono text-[10px] text-mist-400">
              <span>{stats.daily[0]?.day.slice(5)}</span>
              <span>today</span>
            </div>
          </section>

          {/* Live feed */}
          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-ink-700/80 px-4 py-3.5">
              <h2 className="text-sm font-semibold text-mist-100">Live event feed</h2>
              <span className="chip">
                <span className="h-1.5 w-1.5 animate-pulse-slow rounded-full bg-signal" />
                tailing
              </span>
            </div>
            <div className="max-h-[340px] divide-y divide-ink-800 overflow-y-auto">
              {recentEvents.length === 0 && <div className="px-4 py-8 text-center text-xs text-mist-400">No events yet.</div>}
              {recentEvents.map((ev) => {
                const dossierId = (ev.payload as { dossierId?: string })?.dossierId;
                const risk = (ev.payload as { riskLevel?: string })?.riskLevel;
                const simulated = (ev.payload as { simulated?: boolean })?.simulated;
                const color =
                  ev.type === 'submit' || ev.type === 'trap'
                    ? '#f43f5e'
                    : ev.type === 'visit'
                      ? '#3dd6f5'
                      : ev.type === 'mousemove' || ev.type === 'click'
                        ? '#34d399'
                        : '#7d8aa3';
                return (
                  <div
                    key={ev.id}
                    className={cn('flex items-start gap-3 px-4 py-2.5', dossierId && 'cursor-pointer hover:bg-ink-800/50')}
                    onClick={() => dossierId && router.push(`/app/dossiers/${dossierId}`)}
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color, boxShadow: `0 0 6px ${color}` }} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-medium text-mist-200">{SIGNAL_LABEL[ev.type] ?? ev.type}</span>
                        <span className="shrink-0 font-mono text-[10px] text-mist-400">{formatRelative(ev.at, now)}</span>
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[11px] text-mist-400">
                        {ev.ip}
                        {simulated ? ' · simulated' : ''}
                        {ev.trapSlug ? ` · /r/${ev.trapSlug}` : ''}
                      </div>
                    </div>
                    {risk && <span className="mt-0.5 shrink-0 text-[10px] font-mono uppercase" style={{ color: RISK_META[risk as keyof typeof RISK_META]?.color }}>{risk}</span>}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* Trap strip */}
      {traps.length > 0 && (
        <section className="panel mt-4 overflow-hidden">
          <div className="flex items-center justify-between border-b border-ink-700/80 px-4 py-3.5">
            <h2 className="text-sm font-semibold text-mist-100">Your traps</h2>
            <Link href="/app/traps" className="inline-flex items-center gap-1 text-xs text-signal transition-colors hover:text-mist-100">
              Manage traps <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid gap-px bg-ink-700/60 sm:grid-cols-2 xl:grid-cols-3">
            {traps.slice(0, 6).map((t) => (
              <Link key={t.id} href="/app/traps" className="group flex items-center gap-3 bg-ink-900/70 px-4 py-3.5 transition-colors hover:bg-ink-800/70">
                <PlatformIcon platform={t.platform} size={34} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-mist-100">{t.label}</span>
                    {!t.active && <span className="chip">paused</span>}
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[11px] text-mist-400">/r/{t.slug}</div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-sm text-mist-100">{t.dossiers}</div>
                  <div className="text-[10px] uppercase tracking-wider text-mist-400">dossiers</div>
                </div>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-mist-400 transition-colors group-hover:text-signal" />
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
