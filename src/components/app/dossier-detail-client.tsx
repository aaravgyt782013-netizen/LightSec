'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  Camera,
  Check,
  Clock,
  Crosshair,
  Fingerprint,
  Globe2,
  KeyRound,
  Layers,
  Lock,
  MapPin,
  MousePointerClick,
  Network,
  Radar,
  Server,
  ShieldAlert,
  Skull,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { AutoRefresh, RefreshButton } from '@/components/app/auto-refresh';
import { CopyButton } from '@/components/copy-button';
import { DnaPanel } from '@/components/dna-panel';
import { PlatformIcon } from '@/components/platform-icon';
import { RiskBadge } from '@/components/ui/risk-badge';
import { RiskRing } from '@/components/risk-ring';
import { ThreatMap } from '@/components/threat-map';
import { RISK_META, SIGNALS } from '@/lib/signals';
import type { DossierDetail } from '@/lib/types';
import { cn, countryName, flagEmoji, formatDateTime, formatDuration, formatRelative } from '@/lib/utils';

const EVENT_ICON: Record<string, React.ComponentType<{ className?: string; size?: number }>> = {
  visit: Radar,
  submit: KeyRound,
  mousemove: MousePointerClick,
  click: MousePointerClick,
  heartbeat: Clock,
  leave: ArrowUpRight,
  trap: Crosshair,
};

const EVENT_COLOR: Record<string, string> = {
  visit: '#3dd6f5',
  submit: '#f43f5e',
  mousemove: '#34d399',
  click: '#34d399',
  heartbeat: '#7d8aa3',
  leave: '#7d8aa3',
  trap: '#fb923c',
};

function Fact({ label, value, mono = true, accent }: { label: string; value?: string | number | null; mono?: boolean; accent?: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-ink-700 bg-ink-950/50 px-3.5 py-2.5">
      <div className="text-[10px] uppercase tracking-[0.14em] text-mist-400">{label}</div>
      <div className={cn('mt-1 truncate text-[13px]', mono ? 'font-mono' : 'font-medium', accent ? '' : 'text-mist-100')} style={accent ? { color: accent } : undefined} title={value ? String(value) : undefined}>
        {value === undefined || value === null || value === '' ? '—' : value}
      </div>
    </div>
  );
}

export function DossierDetailClient({ detail, vault = false }: { detail: DossierDetail; vault?: boolean }) {
  const router = useRouter();
  const { dossier: d, events, trap, relatedIps, timeline } = detail;
  const [deleting, setDeleting] = useState(false);
  const meta = RISK_META[d.riskLevel];
  const captured = Array.isArray(d.meta.captured)
    ? (d.meta.captured as Array<{ identity?: string | null; secret?: string | null; via?: string; at?: number; encrypted?: boolean; locked?: boolean }>)
    : [];
  const latest = captured[captured.length - 1];
  const vaultLocked = latest?.locked === true;
  const baitRead = Array.isArray(d.meta.baitRead) ? (d.meta.baitRead as string[]) : [];
  const networkType = d.geo.hosting ? 'Datacenter / cloud' : d.geo.proxy ? 'Proxy / VPN exit' : d.geo.countryCode ? 'Likely residential' : 'Unknown';
  const related = relatedIps.length > 0;

  async function remove() {
    if (!window.confirm('Delete this dossier permanently?')) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/dossiers/${d.id}`, { method: 'DELETE' });
      if (res.ok) router.push('/app/dossiers');
      else setDeleting(false);
    } catch {
      setDeleting(false);
    }
  }

  const mapPoints =
    typeof d.geo.lat === 'number' && typeof d.geo.lon === 'number'
      ? [
          {
            id: d.id,
            lat: d.geo.lat,
            lon: d.geo.lon,
            riskLevel: d.riskLevel,
            riskScore: d.riskScore,
            city: d.geo.city,
            country: d.geo.country,
            countryCode: d.geo.countryCode,
            ip: d.ip,
            label: d.trapLabel ?? undefined,
          },
        ]
      : [];

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <AutoRefresh intervalMs={12000} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/app/dossiers" className="inline-flex items-center gap-2 text-sm text-mist-300 transition-colors hover:text-mist-100">
          <ArrowLeft className="h-4 w-4" />
          All dossiers
        </Link>
        <div className="flex items-center gap-2">
          <RefreshButton />
          <button type="button" onClick={remove} disabled={deleting} className="btn btn-danger btn-sm">
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      </div>

      {/* Header banner */}
      <div className="panel relative mt-4 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 opacity-60" style={{ background: `radial-gradient(ellipse 60% 90% at 100% 0%, ${meta.color}22, transparent 70%)` }} />
        <div className="relative flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center">
          <RiskRing score={d.riskScore} level={d.riskLevel} size={132} stroke={10} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <PlatformIcon platform={d.platform ?? 'generic'} size={30} />
              <span className="text-sm font-medium text-mist-200">{d.trapLabel ?? d.trapSlug ?? 'Untracked trap'}</span>
              <RiskBadge level={d.riskLevel} size="md" />
              {d.meta.simulated === true && <span className="chip border-cyan-glow/30 text-cyan-glow">simulated</span>}
              {d.submitted && <span className="chip border-danger/30 text-[#ff9db0]">secret captured</span>}
            </div>
            <h1 className="mt-3 flex flex-wrap items-center gap-3 font-mono text-2xl font-semibold tracking-tight sm:text-[1.9rem]">
              {d.ip}
              <CopyButton value={d.ip} variant="bare" label="copy IP" copiedLabel="copied" />
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-mist-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="text-base">{flagEmoji(d.geo.countryCode)}</span>
                {[d.geo.city, d.geo.region, countryName(d.geo.countryCode, d.geo.country)].filter(Boolean).join(', ') || 'Unknown location'}
              </span>
              {(d.geo.org || d.geo.isp) && (
                <span className="inline-flex items-center gap-1.5">
                  <Network className="h-3.5 w-3.5 text-mist-400" />
                  {d.geo.org || d.geo.isp}
                </span>
              )}
              {d.geo.asn && (
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-mist-400">
                  <Server className="h-3.5 w-3.5" />
                  {d.geo.asn}
                </span>
              )}
            </div>
            <p className="mt-3 max-w-2xl text-sm text-mist-400">{meta.description}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-mist-400">
              <span>dossier {d.id}</span>
              <span>·</span>
              <span>first seen {formatDateTime(d.createdAt)}</span>
              <span>·</span>
              <span>updated {formatRelative(d.updatedAt, Date.now())}</span>
              <span>·</span>
              <span>{d.eventCount} events</span>
            </div>
          </div>
        </div>
        {related && (
          <div className="relative flex flex-wrap items-center gap-2 border-t border-ink-700/70 bg-ink-950/40 px-5 py-3 sm:px-6">
            <span className="inline-flex items-center gap-1.5 text-xs text-mist-400">
              <Layers className="h-3.5 w-3.5 text-violet-glow" />
              Same fingerprint seen at:
            </span>
            {relatedIps.map((ip) => (
              <span key={ip} className="chip font-mono">{ip}</span>
            ))}
          </div>
        )}
      </div>

      {/* Captured evidence */}
      {latest && (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="panel border-danger/30 p-4">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-[#ff9db0]">
              <KeyRound className="h-3.5 w-3.5" />
              Decoy identity they typed
            </div>
            <div className="mt-2 break-all font-mono text-lg text-mist-100">{latest.identity || <span className="text-mist-400">—</span>}</div>
            <div className="mt-1 text-[11px] text-mist-400">Bait, not your real handle.</div>
          </div>
          <div className="panel border-danger/30 p-4">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-[#ff9db0]">
              <Lock className="h-3.5 w-3.5" />
              Decoy secret stolen
            </div>
            <div className="mt-2 break-all font-mono text-lg text-mist-100">
              {vaultLocked ? (
                <span className="text-mist-400">🔒 Key mismatch — stored under an older key</span>
              ) : (
                latest.secret || <span className="text-mist-400">—</span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
              <span className="flex items-center gap-1.5 text-ok">
                <Check className="h-3 w-3" />
                Never valid on the real service
              </span>
              <span className={cn('chip text-[10px]', vault ? 'border-signal/30 text-signal' : 'border-ink-600 text-mist-400')}>
                {vault ? 'AES-256-GCM vault · decrypted for this page only' : 'vault off (no capture key set)'}
              </span>
            </div>
          </div>
          <div className="panel p-4">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-mist-400">
              <Camera className="h-3.5 w-3.5" />
              How it was captured
            </div>
            <div className="mt-2 text-lg font-medium text-mist-100">
              {latest.via === 'direct-post' ? 'Direct POST to trap endpoint' : 'Decoy form submission'}
            </div>
            <div className="mt-1 text-[11px] text-mist-400">
              {latest.via === 'direct-post'
                ? 'A script posted credentials without rendering the page.'
                : `Submitted ${formatDuration(Math.max(0, (latest.at ?? d.updatedAt) - d.createdAt))} after first contact.`}
            </div>
          </div>
        </div>
      )}

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        {/* Left column */}
        <div className="space-y-4">
          {/* Signals */}
          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-ink-700/80 px-5 py-3.5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-mist-100">
                <TriangleAlert className="h-4 w-4 text-danger" />
                Signals that fired
              </h2>
              <span className="font-mono text-[11px] text-mist-400">{d.signals.length} triggered</span>
            </div>
            {d.signals.length === 0 ? (
              <div className="p-5 text-sm text-mist-400">No anti-human signals fired. This visitor behaved like a normal browser.</div>
            ) : (
              <div className="divide-y divide-ink-800">
                {d.signals.map((sig) => (
                  <div key={sig.id} className="flex items-start gap-3.5 px-5 py-3.5">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-danger/10 text-danger">
                      <ShieldAlert className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[13px] font-medium text-mist-100">{sig.label}</span>
                        <span className="rounded-md border border-ink-600 bg-ink-900/70 px-1.5 py-0.5 font-mono text-[10px] text-mist-300">+{sig.weight} pts</span>
                      </div>
                      {sig.detail && <div className="mt-1 break-words font-mono text-[11px] text-mist-300">{sig.detail}</div>}
                      {SIGNALS[sig.id]?.description && (
                        <div className="mt-1 text-[11px] text-mist-400">{SIGNALS[sig.id].description}</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Evidence table */}
          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-ink-700/80 px-5 py-3.5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-mist-100">
                <Fingerprint className="h-4 w-4 text-signal" />
                Collected evidence
              </h2>
              <span className="font-mono text-[11px] text-mist-400">{d.evidence.length} items</span>
            </div>
            <div className="grid gap-px bg-ink-700/50 sm:grid-cols-2">
              {d.evidence.map((ev, i) => {
                const kindColor = ev.kind === 'captured' ? '#ff4d6d' : ev.kind === 'observed' ? '#3dd6f5' : '#b388ff';
                return (
                  <div key={`${ev.label}-${i}`} className="flex items-start justify-between gap-3 bg-ink-900/70 px-4 py-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.12em] text-mist-400">
                        <span className="h-1.5 w-1.5 rounded-full" style={{ background: kindColor }} />
                        {ev.label}
                        <span className="rounded px-1 py-px text-[9px] normal-case tracking-normal" style={{ color: kindColor, background: `${kindColor}1a` }}>{ev.kind}</span>
                      </div>
                      <div className="mt-1 break-all font-mono text-[12px] text-mist-100">{ev.value}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Timeline */}
          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-ink-700/80 px-5 py-3.5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-mist-100">
                <Activity className="h-4 w-4 text-cyan-glow" />
                Behaviour timeline
              </h2>
              <span className="font-mono text-[11px] text-mist-400">{events.length} events</span>
            </div>
            {timeline.length === 0 ? (
              <div className="p-5 text-sm text-mist-400">No events recorded for this dossier.</div>
            ) : (
              <ol className="relative px-5 py-4">
                <span className="absolute left-[2.15rem] top-5 bottom-5 w-px bg-ink-700" aria-hidden="true" />
                {timeline.map((item, i) => {
                  const Icon = EVENT_ICON[item.type] ?? Activity;
                  const color = EVENT_COLOR[item.type] ?? '#7d8aa3';
                  return (
                    <li key={`${item.at}-${i}`} className="relative flex items-start gap-3.5 pb-3.5 last:pb-0">
                      <span className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-ink-600 bg-ink-900" style={{ color }}>
                        <Icon size={12} />
                      </span>
                      <div className="min-w-0 flex-1 pt-0.5">
                        <div className="text-[13px] text-mist-100">{item.summary}</div>
                        <div className="mt-0.5 font-mono text-[10px] text-mist-400">
                          {formatDateTime(item.at)} · +{Math.max(0, item.at - d.createdAt)}ms
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>

        {/* Right column */}
        <div className="space-y-4">
          <section className="panel p-5">
            <DnaPanel dna={d.dna} />
          </section>

          {/* Location */}
          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-ink-700/80 px-5 py-3.5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-mist-100">
                <Globe2 className="h-4 w-4 text-cyan-glow" />
                Network & location
              </h2>
              <span className="chip">{d.geo.source === 'headers' ? 'edge headers' : d.geo.source === 'provider' ? 'geoip provider' : 'unknown'}</span>
            </div>
            {mapPoints.length > 0 ? (
              <div className="border-b border-ink-700/70 p-2">
                <ThreatMap points={mapPoints} showLabels selectedId={d.id} />
              </div>
            ) : (
              <div className="border-b border-ink-700/70 px-5 py-6 text-center text-xs text-mist-400">No coordinates available for this IP.</div>
            )}
            <div className="grid grid-cols-2 gap-2 p-4">
              <Fact label="IP address" value={d.ip} />
              <Fact label="Network type" value={networkType} accent={d.geo.hosting ? '#fb923c' : d.geo.proxy ? '#fbbf24' : '#34d399'} />
              <Fact label="City" value={d.geo.city} mono={false} />
              <Fact label="Region" value={d.geo.region} mono={false} />
              <Fact label="Country" value={d.geo.countryCode ? `${flagEmoji(d.geo.countryCode)} ${countryName(d.geo.countryCode, d.geo.country)}` : d.geo.country} mono={false} />
              <Fact label="Timezone" value={d.geo.timezone} />
              <Fact label="ISP" value={d.geo.isp} />
              <Fact label="Organisation" value={d.geo.org} />
              <Fact label="ASN" value={d.geo.asn} />
              <Fact label="Coordinates" value={typeof d.geo.lat === 'number' && typeof d.geo.lon === 'number' ? `${d.geo.lat.toFixed(4)}, ${d.geo.lon.toFixed(4)}` : undefined} />
            </div>
          </section>

          {/* Device fingerprint */}
          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-ink-700/80 px-5 py-3.5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-mist-100">
                <Camera className="h-4 w-4 text-signal" />
                Device fingerprint
              </h2>
              <span className="font-mono text-[11px] text-mist-400">{d.browser.browser} · {d.browser.os}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 p-4">
              <Fact label="Browser" value={`${d.browser.browser}${d.browser.browserVersion ? ` ${d.browser.browserVersion}` : ''}`} mono={false} />
              <Fact label="Operating system" value={d.browser.os} mono={false} />
              <Fact label="Timezone" value={d.browser.timezone} />
              <Fact label="Language" value={d.browser.language ? `${d.browser.language}${d.browser.languages?.length ? ` (${d.browser.languages.slice(0, 3).join(', ')})` : ''}` : undefined} />
              <Fact label="Screen" value={d.browser.screen} />
              <Fact label="Viewport" value={d.browser.viewport} />
              <Fact label="Platform" value={d.browser.platform} />
              <Fact label="CPU cores" value={d.browser.cores || undefined} />
              <Fact label="Device memory" value={d.browser.memory ? `${d.browser.memory} GB` : undefined} />
              <Fact label="Touch" value={d.browser.touch === undefined ? undefined : d.browser.touch ? 'yes' : 'no'} />
              <Fact label="WebDriver" value={d.browser.webdriver === undefined ? undefined : d.browser.webdriver ? 'true (automated)' : 'false'} accent={d.browser.webdriver ? '#f43f5e' : undefined} />
              <Fact label="Canvas hash" value={d.browser.canvasHash} />
              <Fact label="WebGL renderer" value={d.browser.webgl} />
              <div className="col-span-2">
                <div className="rounded-xl border border-ink-700 bg-ink-950/50 px-3.5 py-2.5">
                  <div className="text-[10px] uppercase tracking-[0.14em] text-mist-400">User-Agent</div>
                  <div className="mt-1 break-all font-mono text-[11px] leading-relaxed text-mist-200">{d.browser.userAgent}</div>
                </div>
              </div>
            </div>
          </section>

          {/* Behaviour */}
          <section className="panel p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-mist-100">
              <MousePointerClick className="h-4 w-4 text-cyan-glow" />
              Behaviour
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Fact label="Pointer events" value={String(d.meta.pointerEvents ?? 0)} accent={Number(d.meta.pointerEvents ?? 0) === 0 ? '#f43f5e' : undefined} />
              <Fact label="Key events" value={String(d.meta.keyEvents ?? 0)} />
              <Fact label="Time on trap" value={formatDuration(d.timeOnTrapMs)} />
              <Fact label="First event" value={d.firstEventType} />
              <Fact label="Submitted decoy" value={d.submitted ? 'yes' : 'no'} accent={d.submitted ? '#f43f5e' : undefined} />
              <Fact label="Bait keys read" value={baitRead.length ? baitRead.join(', ') : 'none'} />
              <Fact label="Submission path" value={typeof d.meta.lastSubmitVia === 'string' ? d.meta.lastSubmitVia : undefined} />
              <Fact label="Referrer" value={typeof d.meta.referer === 'string' && d.meta.referer ? d.meta.referer : undefined} />
              <Fact label="Fingerprint hash" value={typeof d.meta.fingerprintHash === 'string' ? d.meta.fingerprintHash : undefined} />
              <Fact label="IP hash" value={d.ipHash} />
            </div>
          </section>

          {trap && (
            <section className="panel p-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-mist-100">
                <Radar className="h-4 w-4 text-signal" />
                Trap
              </h2>
              <div className="mt-3 flex items-center gap-3 rounded-xl border border-ink-700 bg-ink-950/50 p-3">
                <PlatformIcon platform={trap.platform} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-mist-100">{trap.label}</div>
                  <div className="truncate font-mono text-[11px] text-mist-400">/r/{trap.slug}</div>
                </div>
                <Link href="/app/traps" className="btn btn-ghost btn-sm">
                  Manage
                </Link>
              </div>
            </section>
          )}

          <div className="flex items-start gap-2.5 rounded-xl border border-ink-700 bg-ink-950/50 px-4 py-3 text-[11px] leading-relaxed text-mist-400">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mist-400" />
            <span>
              IP geolocation is approximate and comes from a third-party GeoIP provider (or the edge headers of the
              host). Automation signals are heuristics — treat the dossier as evidence to investigate, not a verdict.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
