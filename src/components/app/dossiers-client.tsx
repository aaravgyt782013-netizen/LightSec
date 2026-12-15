'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ArrowUpRight, FileText, Filter, Search, Skull, Trash2, X } from 'lucide-react';
import { AutoRefresh, LiveBadge, RefreshButton } from '@/components/app/auto-refresh';
import { PlatformIcon, RiskDot } from '@/components/platform-icon';
import { RiskBadge } from '@/components/ui/risk-badge';
import { ThreatDna } from '@/components/threat-dna';
import type { Dossier } from '@/lib/types';
import { cn, flagEmoji, formatNumber, formatRelative, truncate } from '@/lib/utils';

type RiskFilter = 'all' | 'critical' | 'high' | 'medium' | 'low';
type SortKey = 'recent' | 'risk';

export function DossiersClient({ dossiers, now }: { dossiers: Dossier[]; now: number }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [risk, setRisk] = useState<RiskFilter>('all');
  const [sort, setSort] = useState<SortKey>('recent');
  const [deleting, setDeleting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const simulatedCount = dossiers.filter((d) => d.meta?.simulated === true).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = dossiers.filter((d) => {
      if (risk !== 'all' && d.riskLevel !== risk) return false;
      if (!q) return true;
      const haystack = [
        d.ip,
        d.geo.city,
        d.geo.country,
        d.geo.isp,
        d.geo.org,
        d.trapLabel,
        d.trapSlug,
        d.browser.browser,
        d.browser.os,
        ...d.signals.map((s) => s.id),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
    return list.sort((a, b) => (sort === 'risk' ? b.riskScore - a.riskScore || b.createdAt - a.createdAt : b.createdAt - a.createdAt));
  }, [dossiers, query, risk, sort]);

  async function deleteDossier(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (!window.confirm('Delete this dossier? This cannot be undone.')) return;
    setDeleting(id);
    try {
      await fetch(`/api/dossiers/${id}`, { method: 'DELETE' });
      router.refresh();
    } finally {
      setDeleting(null);
    }
  }

  async function clearSimulated() {
    if (!window.confirm(`Remove ${simulatedCount} simulated dossier${simulatedCount === 1 ? '' : 's'}? Real captures are untouched.`)) return;
    setBusy(true);
    try {
      await fetch('/api/dossiers/clear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ onlySimulated: true }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const counts = {
    all: dossiers.length,
    critical: dossiers.filter((d) => d.riskLevel === 'critical').length,
    high: dossiers.filter((d) => d.riskLevel === 'high').length,
    medium: dossiers.filter((d) => d.riskLevel === 'medium').length,
    low: dossiers.filter((d) => d.riskLevel === 'low').length,
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <AutoRefresh intervalMs={9000} />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow flex items-center gap-2">
            <FileText className="h-3.5 w-3.5 text-signal" />
            Intelligence archive
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Stealer dossiers</h1>
          <p className="mt-1.5 max-w-xl text-sm text-mist-400">
            Every visitor who hit a trap, fingerprinted and scored. Open one to see the exact evidence that gave them away.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <LiveBadge enabled />
          <RefreshButton />
          <Link href="/app/simulator" className="btn btn-ghost btn-sm">
            <Skull className="h-3.5 w-3.5 text-danger" />
            Simulator
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="panel mt-6 p-3.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-mist-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="input pl-9"
              placeholder="Search IP, city, ISP, browser, signal…"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-mist-400 hover:text-mist-100" aria-label="Clear search">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1.5 text-[11px] text-mist-400"><Filter className="h-3 w-3" /> Risk</span>
            {(['all', 'critical', 'high', 'medium', 'low'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRisk(r)}
                className={cn(
                  'rounded-lg border px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors',
                  risk === r ? 'border-signal/60 bg-signal/10 text-signal' : 'border-ink-600 bg-ink-900/60 text-mist-300 hover:text-mist-100',
                )}
              >
                {r} <span className="opacity-60">{counts[r]}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="input w-auto py-1.5 text-xs"
              aria-label="Sort dossiers"
            >
              <option value="recent">Newest first</option>
              <option value="risk">Highest risk</option>
            </select>
          </div>
        </div>
        {simulatedCount > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink-700 bg-ink-950/50 px-3 py-2">
            <span className="text-[11px] text-mist-400">
              {formatNumber(simulatedCount)} of these dossiers came from the stealer simulator.
            </span>
            <button type="button" onClick={clearSimulated} disabled={busy} className="btn btn-ghost btn-sm">
              <Trash2 className="h-3 w-3" />
              Clear simulated
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="panel mt-4 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-ink-600 bg-ink-900">
              <FileText className="h-5 w-5 text-mist-400" />
            </div>
            <div className="text-sm font-medium text-mist-200">{dossiers.length === 0 ? 'No dossiers yet' : 'No dossiers match those filters'}</div>
            <p className="max-w-sm text-xs text-mist-400">
              {dossiers.length === 0
                ? 'Arm a trap and share its link, or run the simulator to watch a bot get fingerprinted.'
                : 'Try clearing the search or switching the risk filter.'}
            </p>
            {dossiers.length === 0 && (
              <Link href="/app/simulator" className="btn btn-primary btn-sm">
                <Skull className="h-3.5 w-3.5" />
                Run the simulator
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Attacker</th>
                  <th>Trap</th>
                  <th>Signals</th>
                  <th>Risk</th>
                  <th className="hidden md:table-cell">Threat DNA</th>
                  <th className="hidden lg:table-cell">Evidence</th>
                  <th className="hidden sm:table-cell">When</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((d) => (
                  <tr key={d.id} className="cursor-pointer" onClick={() => router.push(`/app/dossiers/${d.id}`)}>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <RiskDot level={d.riskLevel} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-mono text-xs text-mist-100">
                            {d.ip}
                            {d.meta?.simulated === true && <span className="rounded border border-ink-600 px-1 py-px text-[9px] uppercase tracking-wider text-mist-400">sim</span>}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 text-[11px] text-mist-400">
                            <span>{flagEmoji(d.geo.countryCode)}</span>
                            <span className="truncate">{d.geo.city ? `${d.geo.city}, ${d.geo.countryCode || d.geo.country || ''}` : d.geo.country || 'Unknown'}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <PlatformIcon platform={d.platform ?? 'generic'} size={22} />
                        <span className="truncate text-xs text-mist-200">{truncate(d.trapLabel ?? d.trapSlug ?? 'untracked', 18)}</span>
                      </div>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {d.signals.slice(0, 2).map((s) => (
                          <span key={s.id} className="rounded-md border border-ink-600 bg-ink-900/70 px-1.5 py-0.5 text-[10px] text-mist-300">
                            {s.label.length > 22 ? `${s.label.slice(0, 21)}…` : s.label}
                          </span>
                        ))}
                        {d.signals.length > 2 && (
                          <span className="rounded-md border border-ink-700 px-1.5 py-0.5 font-mono text-[10px] text-mist-400">+{d.signals.length - 2}</span>
                        )}
                        {d.signals.length === 0 && <span className="text-[11px] text-mist-400">—</span>}
                      </div>
                    </td>
                    <td>
                      <RiskBadge level={d.riskLevel} score={d.riskScore} size="sm" />
                    </td>
                    <td className="hidden w-[110px] min-w-[90px] md:table-cell">
                      <ThreatDna dna={d.dna} height={7} />
                    </td>
                    <td className="hidden lg:table-cell">
                      {d.submitted ? (
                        <span className="chip border-danger/30 text-[#ff9db0]">secret captured</span>
                      ) : (
                        <span className="chip">recon only</span>
                      )}
                    </td>
                    <td className="hidden whitespace-nowrap text-xs text-mist-400 sm:table-cell">{formatRelative(d.createdAt, now)}</td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={(e) => deleteDossier(d.id, e)}
                          disabled={deleting === d.id}
                          className="rounded-lg p-1.5 text-mist-400 transition-colors hover:bg-danger/10 hover:text-danger"
                          aria-label="Delete dossier"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                        <ArrowUpRight className="h-3.5 w-3.5 text-mist-400" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {filtered.length > 0 && (
        <div className="mt-3 flex items-center justify-between px-1 text-[11px] text-mist-400">
          <span>
            Showing {filtered.length} of {dossiers.length} dossiers
          </span>
          <span className="font-mono">click a row to open the dossier</span>
        </div>
      )}
    </div>
  );
}
