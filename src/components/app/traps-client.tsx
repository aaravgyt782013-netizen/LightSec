'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  FileText,
  Globe2,
  KeyRound,
  Link2,
  Loader2,
  Pause,
  Play,
  Plus,
  Puzzle,
  QrCode,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import { CopyButton } from '@/components/copy-button';
import { PlatformIcon, RiskDot } from '@/components/platform-icon';
import { QrCode as QrCodeView } from '@/components/qr-code';
import { PLATFORMS, PLATFORM_GROUPS, getPlatform } from '@/lib/platforms';
import type { PlatformId, TrapWithStats } from '@/lib/types';
import { cn, formatDateTime, formatRelative } from '@/lib/utils';

interface Props {
  initialTraps: TrapWithStats[];
  origin: string;
}

export function TrapsClient({ initialTraps, origin }: Props) {
  const router = useRouter();
  const [traps, setTraps] = useState<TrapWithStats[]>(initialTraps);
  const [showCreate, setShowCreate] = useState(initialTraps.length === 0);
  const [qrTrap, setQrTrap] = useState<TrapWithStats | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Create-form state
  const [platform, setPlatform] = useState<PlatformId>('instagram');
  const [label, setLabel] = useState('');
  const [decoyIdentity, setDecoyIdentity] = useState('');
  const [decoyEmail, setDecoyEmail] = useState('');
  const [note, setNote] = useState('');
  const [captcha, setCaptcha] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTraps(initialTraps);
  }, [initialTraps]);

  const platformDef = getPlatform(platform);
  const identityLabel = platformDef.lookup?.label ?? 'Email or username';

  // Preselect the platform when a "protect this account" button is clicked.
  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get('platform');
    if (!raw) return;
    const match = PLATFORMS.find((p) => p.id === raw);
    if (match) {
      setPlatform(match.id);
      setShowCreate(true);
      const el = document.getElementById('create-trap');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  async function createTrap(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const res = await fetch('/api/traps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform,
          label: label.trim() || undefined,
          decoyIdentity: decoyIdentity.trim() || undefined,
          decoyEmail: decoyEmail.trim() || undefined,
          note: note.trim() || undefined,
          captcha,
        }),
      });
      const json = (await res.json()) as { ok: boolean; trap?: TrapWithStats; error?: string };
      if (!res.ok || !json.ok || !json.trap) throw new Error(json.error || 'Could not create trap');
      setTraps((prev) => [{ ...json.trap!, hits: 0, dossiers: 0, lastHitAt: null, topRisk: 0, lastRiskLevel: null }, ...prev]);
      setLabel('');
      setDecoyIdentity('');
      setDecoyEmail('');
      setNote('');
      setCaptcha(false);
      setShowCreate(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setCreating(false);
    }
  }

  async function toggleCaptcha(trap: TrapWithStats) {
    setBusyId(trap.id);
    try {
      const res = await fetch(`/api/traps/${trap.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ captcha: !trap.captcha }),
      });
      const json = (await res.json()) as { ok: boolean; trap?: TrapWithStats };
      if (json.ok && json.trap) {
        setTraps((prev) => prev.map((t) => (t.id === trap.id ? { ...t, captcha: json.trap!.captcha } : t)));
      }
    } finally {
      setBusyId(null);
      router.refresh();
    }
  }

  async function toggleActive(trap: TrapWithStats) {
    setBusyId(trap.id);
    try {
      const res = await fetch(`/api/traps/${trap.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !trap.active }),
      });
      const json = (await res.json()) as { ok: boolean; trap?: TrapWithStats };
      if (json.ok && json.trap) {
        setTraps((prev) => prev.map((t) => (t.id === trap.id ? { ...t, ...json.trap! } : t)));
      }
    } finally {
      setBusyId(null);
      router.refresh();
    }
  }

  async function removeTrap(trap: TrapWithStats) {
    if (!window.confirm(`Delete “${trap.label}”? The /r/${trap.slug} link stops working immediately.`)) return;
    setBusyId(trap.id);
    try {
      const res = await fetch(`/api/traps/${trap.id}`, { method: 'DELETE' });
      if (res.ok) setTraps((prev) => prev.filter((t) => t.id !== trap.id));
    } finally {
      setBusyId(null);
      router.refresh();
    }
  }

  const trapUrl = (t: { slug: string }) => `${origin}/r/${t.slug}`;
  const totalDossiers = traps.reduce((s, t) => s + t.dossiers, 0);
  const activeCount = traps.filter((t) => t.active).length;

  const groupedOptions = useMemo(
    () => PLATFORM_GROUPS.map((g) => ({ ...g, platforms: g.ids.map((id) => getPlatform(id)) })),
    [],
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow flex items-center gap-2">
            <Link2 className="h-3.5 w-3.5 text-signal" />
            Trap network
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Decoy traps</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-mist-400">
            Each trap is a realistic decoy sign-in page with its own link. Leave the link where thieves look —
            anyone who tries to log in gets fingerprinted and filed, and the password they take is bait.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-4 rounded-xl border border-ink-700 bg-ink-900/60 px-4 py-2 sm:flex">
            <div>
              <div className="font-mono text-lg leading-none text-mist-100">{traps.length}</div>
              <div className="mt-1 text-[10px] uppercase tracking-wider text-mist-400">traps</div>
            </div>
            <div className="h-8 w-px bg-ink-700" />
            <div>
              <div className="font-mono text-lg leading-none text-signal">{activeCount}</div>
              <div className="mt-1 text-[10px] uppercase tracking-wider text-mist-400">armed</div>
            </div>
            <div className="h-8 w-px bg-ink-700" />
            <div>
              <div className="font-mono text-lg leading-none text-mist-100">{totalDossiers}</div>
              <div className="mt-1 text-[10px] uppercase tracking-wider text-mist-400">dossiers</div>
            </div>
          </div>
          <button type="button" onClick={() => setShowCreate((v) => !v)} className="btn btn-primary">
            {showCreate ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showCreate ? 'Close' : 'New trap'}
          </button>
        </div>
      </div>

      {showCreate && (
        <form id="create-trap" onSubmit={createTrap} className="panel mt-6 overflow-hidden">
          <div className="border-b border-ink-700/80 px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-mist-100">
              <Shield className="h-4 w-4 text-signal" />
              Create a decoy trap
            </h2>
            <p className="mt-1 text-xs text-mist-400">
              Choose which account this trap protects. The page looks like that service’s real sign-in — but it never
              contacts the service and never accepts a real password.
            </p>
          </div>

          <div className="grid gap-6 p-5 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="space-y-5">
              <div>
                <div className="mb-2 text-xs font-medium text-mist-200">Which account are you protecting?</div>
                <div className="space-y-3">
                  {groupedOptions.map((group) => (
                    <div key={group.label}>
                      <div className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-mist-400">{group.label}</div>
                      <div className="flex flex-wrap gap-2">
                        {group.platforms.map((p) => {
                          const active = platform === p.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setPlatform(p.id)}
                              className={cn(
                                'inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-all',
                                active
                                  ? 'border-signal/60 bg-signal/[0.08] text-mist-100 shadow-[0_0_0_3px_rgba(184,240,61,0.10)]'
                                  : 'border-ink-600 bg-ink-900/60 text-mist-300 hover:border-ink-500 hover:text-mist-100',
                              )}
                              aria-pressed={active}
                            >
                              <PlatformIcon platform={p.id} size={22} />
                              {p.name}
                              {active && <Check className="h-3 w-3 text-signal" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-mist-200">Trap label</span>
                  <input
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    maxLength={60}
                    className="input"
                    placeholder={`${platformDef.name} decoy`}
                  />
                  <span className="mt-1 block text-[11px] text-mist-400">Internal name — only you see it.</span>
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-mist-200">{identityLabel} on the decoy page</span>
                  <input
                    value={decoyIdentity}
                    onChange={(e) => setDecoyIdentity(e.target.value)}
                    maxLength={64}
                    className="input"
                    placeholder={platformDef.lookup?.decoy}
                  />
                  <span className="mt-1 block text-[11px] text-mist-400">Pre-fill clue — type something fake, not your real handle.</span>
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-mist-200">Decoy contact email (optional)</span>
                  <input
                    value={decoyEmail}
                    onChange={(e) => setDecoyEmail(e.target.value)}
                    maxLength={80}
                    type="email"
                    className="input"
                    placeholder="anything@example.com"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-mist-200">Note (optional)</span>
                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={160}
                    className="input"
                    placeholder="Where you plan to plant this link"
                  />
                </label>
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-700 bg-ink-950/50 px-3.5 py-3">
                <input
                  type="checkbox"
                  checked={captcha}
                  onChange={(e) => setCaptcha(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#b8f03d]"
                />
                <span>
                  <span className="flex items-center gap-1.5 text-xs font-medium text-mist-100">
                    <Puzzle className="h-3.5 w-3.5 text-signal" />
                    Proof-of-work gate (advanced)
                  </span>
                  <span className="mt-1 block text-[11px] leading-relaxed text-mist-400">
                    The decoy page makes the visitor&apos;s browser solve a tiny hash puzzle (~0.2 s for a human).
                    Bots that post straight to the endpoint without solving it, or solve it in under 15 ms, get a{' '}
                    <span className="font-mono text-mist-200">captcha-bypass</span> signal.
                  </span>
                </span>
              </label>

              {error && (
                <div className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs text-[#ffb3c1]">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button type="submit" disabled={creating} className="btn btn-primary">
                  {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  {creating ? 'Arming trap…' : 'Create trap'}
                </button>
                <span className="text-[11px] text-mist-400">
                  The trap link is generated instantly. You can pause or delete it at any time.
                </span>
              </div>
            </div>

            {/* Live preview */}
            <div className="rounded-2xl border border-ink-700 bg-ink-950/60 p-4">
              <div className="eyebrow mb-3">Decoy page preview</div>
              <div className="overflow-hidden rounded-xl border border-ink-700">
                <div className="flex items-center gap-2 border-b border-ink-700 bg-ink-900/80 px-3 py-2">
                  <div className="flex gap-1">
                    <span className="h-2 w-2 rounded-full bg-danger/70" />
                    <span className="h-2 w-2 rounded-full bg-warn/70" />
                    <span className="h-2 w-2 rounded-full bg-ok/70" />
                  </div>
                  <div className="flex flex-1 items-center gap-1.5 rounded-md border border-ink-700 bg-ink-950/70 px-2 py-1">
                    <Shield className="h-2.5 w-2.5 text-mist-400" />
                    <span className="truncate font-mono text-[10px] text-mist-300">{platformDef.name.toLowerCase().replace(/[^a-z]/g, '')}.com{platformDef.path}</span>
                  </div>
                </div>
                <div className="flex h-[240px] flex-col items-center justify-center gap-3 p-5 text-center" style={{ background: platformDef.id === 'tiktok' || platformDef.id === 'x' || platformDef.id === 'github' ? '#0d1117' : '#f8fafc', color: platformDef.id === 'tiktok' || platformDef.id === 'x' || platformDef.id === 'github' ? '#f0f6fc' : '#0f172a' }}>
                  <PlatformIcon platform={platformDef.id} size={40} />
                  <div className="text-sm font-semibold">{platformDef.name} decoy</div>
                  <div className="w-full max-w-[220px] rounded-lg border px-3 py-2 text-left text-[11px]" style={{ borderColor: 'rgba(148,163,184,0.4)' }}>
                    {decoyIdentity || platformDef.lookup?.decoy}
                  </div>
                  <div className="w-full max-w-[220px] rounded-lg border px-3 py-2 text-left text-[11px]" style={{ borderColor: 'rgba(148,163,184,0.4)' }}>
                    ••••••••••••
                  </div>
                  <div
                    className="w-full max-w-[220px] rounded-lg px-3 py-2 text-center text-xs font-semibold"
                    style={{ background: platformDef.brand === '#000000' ? '#111827' : platformDef.brand, color: platformDef.id === 'snapchat' ? '#111827' : '#fff' }}
                  >
                    {platformDef.cta}
                  </div>
                </div>
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-mist-400">
                The live trap page adds hidden honeytoken cookies, a client-side automation probe and the pointer /
                timing tracker. None of it is visible to a normal visitor.
              </p>
            </div>
          </div>
        </form>
      )}

      {/* Trap list */}
      <div className="mt-6 space-y-3">
        {traps.length === 0 && !showCreate && (
          <div className="panel flex flex-col items-center justify-center gap-3 p-12 text-center">
            <Link2 className="h-8 w-8 text-mist-400" />
            <div className="text-sm font-medium text-mist-200">No traps yet</div>
            <p className="max-w-sm text-xs text-mist-400">Create your first decoy trap to start collecting dossiers on anyone who tries to steal your account.</p>
            <button type="button" onClick={() => setShowCreate(true)} className="btn btn-primary btn-sm">
              <Plus className="h-3.5 w-3.5" />
              New trap
            </button>
          </div>
        )}

        {traps.map((trap) => {
          const url = trapUrl(trap);
          const p = getPlatform(trap.platform);
          return (
            <div key={trap.id} className="panel panel-hover overflow-hidden">
              <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                  <div className="relative">
                    <PlatformIcon platform={trap.platform} size={46} />
                    {!trap.active && <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-ink-900 bg-ink-700 text-mist-300"><Pause className="h-2.5 w-2.5" /></span>}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-[0.98rem] font-semibold text-mist-100">{trap.label}</h3>
                      <span className="chip">{p.name}</span>
                      {trap.active ? (
                        <span className="chip border-ok/30 text-ok"><span className="h-1.5 w-1.5 rounded-full bg-ok" />armed</span>
                      ) : (
                        <span className="chip border-mist-400/30">paused</span>
                      )}
                      {trap.captcha && <span className="chip border-violet-glow/30 text-violet-glow"><Puzzle className="h-3 w-3" />PoW gate</span>}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-mist-400">
                      <span className="font-mono text-mist-300">/r/{trap.slug}</span>
                      <span>decoy identity: <span className="font-mono text-mist-300">{trap.decoyIdentity}</span></span>
                      <span>created {formatDateTime(trap.createdAt)}</span>
                    </div>
                    {trap.note && <p className="mt-1 text-[11px] text-mist-400">{trap.note}</p>}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 sm:gap-4">
                  <div className="flex items-center gap-4 rounded-xl border border-ink-700 bg-ink-900/60 px-3.5 py-2">
                    <div className="text-center">
                      <div className="font-mono text-base leading-none text-mist-100">{trap.views}</div>
                      <div className="mt-1 text-[9px] uppercase tracking-wider text-mist-400">views</div>
                    </div>
                    <div className="h-7 w-px bg-ink-700" />
                    <div className="text-center">
                      <div className="font-mono text-base leading-none text-mist-100">{trap.dossiers}</div>
                      <div className="mt-1 text-[9px] uppercase tracking-wider text-mist-400">dossiers</div>
                    </div>
                    <div className="h-7 w-px bg-ink-700" />
                    <div className="text-center">
                      <div className="font-mono text-base leading-none text-mist-100">{trap.submissions}</div>
                      <div className="mt-1 text-[9px] uppercase tracking-wider text-mist-400">captures</div>
                    </div>
                  </div>
                  <div className="hidden flex-col items-end gap-1 lg:flex">
                    {trap.lastHitAt ? (
                      <>
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-mist-300">
                          <RiskDot level={trap.lastRiskLevel ?? 'low'} />
                          last hit {formatRelative(trap.lastHitAt)}
                        </span>
                        <span className="font-mono text-[10px] text-mist-400">top risk {trap.topRisk}/100</span>
                      </>
                    ) : (
                      <span className="font-mono text-[10px] text-mist-400">no hits yet</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-ink-700/70 bg-ink-950/40 px-4 py-3 sm:px-5">
                <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-ink-700 bg-ink-950/70 px-3 py-1.5">
                  <Globe2 className="h-3.5 w-3.5 shrink-0 text-mist-400" />
                  <span className="truncate font-mono text-[11px] text-mist-200">{url}</span>
                </div>
                <CopyButton value={url} label="Copy link" variant="barebtn" className="btn btn-ghost btn-sm" />
                <button type="button" onClick={() => setQrTrap(trap)} className="btn btn-ghost btn-sm">
                  <QrCode className="h-3.5 w-3.5" />
                  QR
                </button>
                <Link href={url} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open
                </Link>
                <Link href="/app/dossiers" className="btn btn-ghost btn-sm">
                  <FileText className="h-3.5 w-3.5" />
                  Dossiers
                </Link>
                <button
                  type="button"
                  disabled={busyId === trap.id}
                  onClick={() => toggleCaptcha(trap)}
                  className="btn btn-ghost btn-sm"
                  title="Toggle the proof-of-work gate for this trap"
                >
                  <Puzzle className="h-3.5 w-3.5" />
                  {trap.captcha ? 'PoW on' : 'PoW off'}
                </button>
                <button
                  type="button"
                  disabled={busyId === trap.id}
                  onClick={() => toggleActive(trap)}
                  className="btn btn-ghost btn-sm"
                >
                  {busyId === trap.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : trap.active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {trap.active ? 'Pause' : 'Arm'}
                </button>
                <button
                  type="button"
                  disabled={busyId === trap.id}
                  onClick={() => removeTrap(trap)}
                  className="btn btn-danger btn-sm"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* How to plant */}
      <section className="panel mt-6 p-5">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-signal" />
          <h2 className="text-sm font-semibold text-mist-100">How to put LightSec around any account</h2>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {[
            {
              title: '1 · Pick the account',
              body: 'Create a trap with the same brand as the account you want to protect — Instagram, Gmail, Discord, GitHub, a bank portal or a custom login.',
            },
            {
              title: '2 · Plant the link',
              body: 'Share the /r/<slug> link on your public bio, in replies to “free followers” bait, or anywhere credential phishers and scrapers look for you.',
            },
            {
              title: '3 · Watch the dossier',
              body: 'When a stealer tries the trap, you get IP, location, network, browser, automation framework, threat DNA and the decoy secret it captured.',
            },
          ].map((s) => (
            <div key={s.title} className="rounded-xl border border-ink-700 bg-ink-900/50 p-4">
              <div className="text-sm font-semibold text-mist-100">{s.title}</div>
              <p className="mt-1.5 text-xs leading-relaxed text-mist-400">{s.body}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-ink-700 bg-ink-950/50 px-3.5 py-3 text-[11px] leading-relaxed text-mist-400">
          <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-signal" />
          <span>
            Never type your real password on a trap page — the secret field is a decoy and nothing on the page is sent
            to the real service. A stealer that takes the bait walks away with a fake secret and leaves its fingerprint behind.
          </span>
        </div>
      </section>

      {/* QR modal */}
      {qrTrap && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" aria-label="Close QR" className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm" onClick={() => setQrTrap(null)} />
          <div className="panel relative w-full max-w-sm p-6 text-center">
            <button type="button" onClick={() => setQrTrap(null)} className="btn btn-ghost btn-sm absolute right-3 top-3 px-2" aria-label="Close">
              <X className="h-4 w-4" />
            </button>
            <div className="eyebrow">Scan to open trap</div>
            <h3 className="mt-1.5 text-lg font-semibold text-mist-100">{qrTrap.label}</h3>
            <div className="mx-auto mt-4 w-fit rounded-2xl border border-ink-700 bg-ink-950/60 p-4">
              <QrCodeView value={trapUrl(qrTrap)} size={200} />
            </div>
            <div className="mt-4 break-all font-mono text-[11px] text-mist-300">{trapUrl(qrTrap)}</div>
            <div className="mt-4 flex justify-center">
              <CopyButton value={trapUrl(qrTrap)} label="Copy trap link" className="btn btn-ghost btn-sm" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
