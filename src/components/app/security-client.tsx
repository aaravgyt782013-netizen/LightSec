'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  Check,
  Clock,
  Crosshair,
  Fingerprint,
  KeyRound,
  Link2,
  ListChecks,
  Loader2,
  Lock,
  LogOut,
  QrCode,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  Sparkles,
  Timer,
  Vault,
} from 'lucide-react';
import { CopyButton } from '@/components/copy-button';
import type { AuditRecord, CaptureVaultInfo } from '@/lib/types';
import { cn, formatRelative } from '@/lib/utils';

interface CanaryInfo {
  key: string;
  label: string;
  placement: string;
  path: string;
  hits: number;
  lastHitAt: number | null;
}

interface TotpInfo {
  configured: boolean;
  secret?: string;
  uri?: string;
  instructions?: string;
}

interface LinkInfo {
  url: string;
  expiresAt: number;
  ttlMinutes: number;
}

const AUDIT_ICON: Record<string, { icon: React.ComponentType<{ className?: string }>; color: string }> = {
  'login.success': { icon: KeyRound, color: 'text-ok' },
  'login.failed': { icon: ShieldOff, color: 'text-[#ffb3c1]' },
  'login.locked': { icon: Lock, color: 'text-[#ffb3c1]' },
  'auth.totp_failed': { icon: ShieldOff, color: 'text-[#ffb3c1]' },
  logout: { icon: LogOut, color: 'text-mist-300' },
  'sessions.revoked': { icon: ShieldOff, color: 'text-warn' },
  'trap.create': { icon: Link2, color: 'text-signal' },
  'trap.update': { icon: Link2, color: 'text-mist-300' },
  'trap.delete': { icon: Link2, color: 'text-[#ffb3c1]' },
  'settings.update': { icon: ListChecks, color: 'text-cyan-glow' },
  'dossiers.clear': { icon: Crosshair, color: 'text-warn' },
  'dossier.delete': { icon: Crosshair, color: 'text-warn' },
  'csrf.blocked': { icon: ShieldOff, color: 'text-[#ffb3c1]' },
  'ratelimit.blocked': { icon: Timer, color: 'text-warn' },
  'canary.tripped': { icon: Crosshair, color: 'text-danger' },
  'auth.setup_magic_link': { icon: Sparkles, color: 'text-signal' },
};

function Card({
  icon: Icon,
  title,
  right,
  children,
  className,
  iconClass = 'text-signal',
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  iconClass?: string;
}) {
  return (
    <section className={cn('panel overflow-hidden', className)}>
      <div className="flex items-center justify-between border-b border-ink-700/80 px-5 py-3.5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-mist-100">
          <Icon className={cn('h-4 w-4', iconClass)} />
          {title}
        </h2>
        {right}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

export function SecurityClient({
  locked,
  totpEnabled,
  storage,
  vault,
  audit,
  canaries,
  origin,
  now,
  sessionExpiresAt,
}: {
  locked: boolean;
  totpEnabled: boolean;
  storage: string;
  vault: CaptureVaultInfo;
  audit: AuditRecord[];
  canaries: CanaryInfo[];
  origin: string;
  now: number;
  sessionExpiresAt: number | null;
}) {
  const router = useRouter();
  const [links, setLinks] = useState<{ magic: LinkInfo; setup: LinkInfo; keySource: string } | null>(null);
  const [linksBusy, setLinksBusy] = useState(false);
  const [linksError, setLinksError] = useState<string | null>(null);
  const [totp, setTotp] = useState<TotpInfo | null>(null);
  const [totpBusy, setTotpBusy] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [revoked, setRevoked] = useState(false);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [nowTs, setNowTs] = useState(now);

  useEffect(() => {
    const id = setInterval(() => setNowTs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  async function mintLinks() {
    setLinksBusy(true);
    setLinksError(null);
    try {
      const res = await fetch('/api/security/links', { cache: 'no-store' });
      const json = (await res.json()) as { ok: boolean; magic?: LinkInfo; setup?: LinkInfo; keySource?: string; error?: string };
      if (!res.ok || !json.ok || !json.magic || !json.setup) throw new Error(json.error || 'Could not create links');
      setLinks({ magic: json.magic, setup: json.setup, keySource: json.keySource ?? 'session secret' });
    } catch (err) {
      setLinksError(err instanceof Error ? err.message : 'Could not create links');
    } finally {
      setLinksBusy(false);
    }
  }

  async function loadTotp() {
    setTotpBusy(true);
    try {
      const res = await fetch('/api/security/totp', { cache: 'no-store' });
      const json = (await res.json()) as { ok: boolean } & TotpInfo;
      if (json.ok) setTotp(json);
    } finally {
      setTotpBusy(false);
    }
  }

  async function revokeAll() {
    if (!window.confirm('Lock the dashboard everywhere? Every device signed in to this dashboard will be signed out immediately.')) return;
    setRevoking(true);
    setRevokeError(null);
    try {
      const res = await fetch('/api/security/revoke', { method: 'POST' });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || 'Could not revoke sessions');
      setRevoked(true);
      setTimeout(() => {
        router.replace('/app/login');
        router.refresh();
      }, 1200);
    } catch (err) {
      setRevokeError(err instanceof Error ? err.message : 'Could not revoke sessions');
      setRevoking(false);
    }
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div>
        <div className="eyebrow flex items-center gap-2">
          <ShieldCheck className="h-3.5 w-3.5 text-signal" /> Control plane
        </div>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Security center</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-mist-400">
          Everything protecting your LightSec dashboard and your captured evidence: session controls, one-time links,
          two-factor sign-in, the encrypted capture vault, hidden canary tokens and the full audit trail.
        </p>
      </div>

      {/* Status strip */}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="panel flex items-center gap-3 p-4">
          <span className={cn('flex h-9 w-9 items-center justify-center rounded-lg', locked ? 'bg-signal/10 text-signal' : 'bg-warn/10 text-warn')}>
            {locked ? <Lock className="h-4 w-4" /> : <ShieldOff className="h-4 w-4" />}
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-mist-100">{locked ? 'Dashboard lock active' : 'Dashboard lock off'}</div>
            <div className="truncate text-[11px] text-mist-400">
              {locked ? (totpEnabled ? 'Password + authenticator (2FA)' : 'Password required') : 'Set LIGHTSEC_DASHBOARD_PASSWORD'}
            </div>
          </div>
        </div>
        <div className="panel flex items-center gap-3 p-4">
          <span className={cn('flex h-9 w-9 items-center justify-center rounded-lg', vault.active ? 'bg-cyan-glow/10 text-cyan-glow' : 'bg-ink-800 text-mist-400')}>
            <Vault className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-mist-100">{vault.active ? 'Capture vault encrypted' : 'Capture vault off'}</div>
            <div className="truncate text-[11px] text-mist-400">
              {vault.encryptedCount} encrypted · {vault.plaintextCount} plaintext
            </div>
          </div>
        </div>
        <div className="panel flex items-center gap-3 p-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-signal/10 text-signal">
            <Clock className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-mist-100">Session expires</div>
            <div className="truncate text-[11px] text-mist-400">
              {sessionExpiresAt ? formatRelative(sessionExpiresAt, nowTs).replace(' ago', ' from now') : locked ? 'on sign-in · 7 days' : 'no expiry'}
            </div>
          </div>
        </div>
        <div className="panel flex items-center gap-3 p-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-glow/10 text-violet-glow">
            <Timer className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-mist-100">Sign-in protection</div>
            <div className="truncate text-[11px] text-mist-400">Lockout after 4 failures · rate-limited</div>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        {/* One-time links */}
        <Card
          icon={Sparkles}
          title="Emergency sign-in links"
          right={
            <button type="button" onClick={mintLinks} disabled={linksBusy} className="btn btn-ghost btn-sm">
              {linksBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Generate fresh links
            </button>
          }
        >
          <p className="text-xs leading-relaxed text-mist-400">
            Signed from this server&apos;s own environment — they unlock the dashboard even if the password form is
            inconvenient. Short-lived and single-purpose; treat them like a temporary key.
          </p>
          {linksError && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs text-[#ffb3c1]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {linksError}
            </div>
          )}
          {!links ? (
            <div className="mt-4 rounded-xl border border-ink-700 bg-ink-950/50 px-4 py-3 text-[11px] leading-relaxed text-mist-400">
              No links generated in this view. Click <span className="font-medium text-mist-200">Generate fresh links</span> to
              mint a 10-minute magic sign-in link and a 30-minute setup link. Links are never stored — they are
              re-computed from the server key each time.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {(
                [
                  ['Magic sign-in link', links.magic, 'One click → signed in for 7 days. Valid for ' + links.magic.ttlMinutes + ' minutes.'],
                  ['Setup link', links.setup, 'Opens a plain server-rendered password form (works without JS). Valid for ' + links.setup.ttlMinutes + ' minutes.'],
                ] as const
              ).map(([label, link, hint]) => (
                <div key={label} className="rounded-xl border border-ink-700 bg-ink-950/50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-mist-100">{label}</span>
                    <CopyButton value={link.url} label="Copy" variant="barebtn" className="btn btn-ghost btn-sm" />
                  </div>
                  <div className="mt-2 break-all rounded-lg border border-ink-700/70 bg-ink-950/70 px-2.5 py-2 font-mono text-[10px] text-mist-200">
                    {link.url}
                  </div>
                  <div className="mt-1.5 text-[11px] text-mist-400">{hint}</div>
                </div>
              ))}
              <div className="text-[10px] text-mist-400">Signed with: {links.keySource}</div>
            </div>
          )}
        </Card>

        {/* Session controls */}
        <Card icon={ShieldOff} title="Sessions & two-factor" iconClass="text-warn">
          <div className="space-y-4">
            <div className="rounded-xl border border-ink-700 bg-ink-950/50 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-mist-100">
                <LogOut className="h-3.5 w-3.5 text-warn" /> Lock dashboard everywhere
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-mist-400">
                Invalidates every session cookie on every device instantly (server-side revocation floor). Use it if you
                signed in on a shared machine or suspect a leaked link.
              </p>
              <button type="button" onClick={revokeAll} disabled={revoking || revoked} className="btn btn-danger btn-sm mt-3">
                {revoking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : revoked ? <Check className="h-3.5 w-3.5" /> : <LogOut className="h-3.5 w-3.5" />}
                {revoked ? 'All sessions revoked — redirecting…' : revoking ? 'Revoking…' : 'Sign out everywhere'}
              </button>
              {revokeError && <p className="mt-2 text-[11px] text-[#ffb3c1]">{revokeError}</p>}
            </div>

            <div className="rounded-xl border border-ink-700 bg-ink-950/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-mist-100">
                  <Smartphone className="h-3.5 w-3.5 text-cyan-glow" /> Authenticator (TOTP 2FA)
                </div>
                <span className={cn('chip', totpEnabled ? 'border-ok/30 text-ok' : 'border-ink-600 text-mist-400')}>
                  {totpEnabled ? 'active' : 'not configured'}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-mist-400">
                {totpEnabled
                  ? 'Sign-in requires the 6-digit code from your authenticator app in addition to the password.'
                  : 'Add LIGHTSEC_TOTP_SECRET in your host environment to require a 6-digit authenticator code at sign-in.'}
              </p>
              {!totpEnabled && (
                <>
                  <button type="button" onClick={loadTotp} disabled={totpBusy} className="btn btn-ghost btn-sm mt-3">
                    {totpBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <QrCode className="h-3.5 w-3.5" />}
                    {totp?.secret ? 'Regenerate secret' : 'Generate a secret'}
                  </button>
                  {totp?.secret && (
                    <div className="mt-3 space-y-2">
                      <div className="rounded-lg border border-ink-700/70 bg-ink-950/70 p-2.5">
                        <div className="text-[10px] uppercase tracking-wider text-mist-400">TOTP secret</div>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <code className="break-all font-mono text-xs text-mist-100">{totp.secret}</code>
                          <CopyButton value={totp.secret} label="Copy" variant="barebtn" className="btn btn-ghost btn-sm" />
                        </div>
                      </div>
                      {totp.uri && (
                        <div className="rounded-lg border border-ink-700/70 bg-ink-950/70 p-2.5">
                          <div className="text-[10px] uppercase tracking-wider text-mist-400">otpauth:// URI</div>
                          <code className="mt-1 block break-all font-mono text-[10px] text-mist-300">{totp.uri}</code>
                        </div>
                      )}
                      {totp.instructions && <p className="text-[11px] leading-relaxed text-mist-400">{totp.instructions}</p>}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] text-mist-400">
              <div className="rounded-lg border border-ink-700 bg-ink-950/50 px-3 py-2">
                <span className="text-mist-400">Storage</span>
                <div className="mt-0.5 font-mono text-mist-200">{storage}</div>
              </div>
              <div className="rounded-lg border border-ink-700 bg-ink-950/50 px-3 py-2">
                <span className="text-mist-400">Origin</span>
                <div className="mt-0.5 truncate font-mono text-mist-200">{origin.replace(/^https?:\/\//, '')}</div>
              </div>
            </div>
          </div>
        </Card>

        {/* Canaries */}
        <Card icon={Crosshair} title="Canary tokens" iconClass="text-danger" right={<span className="font-mono text-[11px] text-mist-400">{canaries.length} planted</span>}>
          <p className="text-xs leading-relaxed text-mist-400">
            Canary URLs exist only for bots: they are hidden in robots.txt, invisible anchors, HTML comments and response
            headers — never in a visible link. Any hit files a dossier with the <span className="font-mono text-mist-200">canary</span> signal.
          </p>
          <div className="mt-4 space-y-2">
            {canaries.map((c) => (
              <div key={c.key} className="flex items-center justify-between gap-3 rounded-xl border border-ink-700 bg-ink-950/50 px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-medium text-mist-100">
                    <span className="truncate">{c.label}</span>
                    <CopyButton value={`${origin.replace(/\/$/, '')}${c.path}`} label="Copy URL" variant="barebtn" className="text-[10px] text-mist-400 hover:text-mist-100" />
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-mist-400">{c.placement}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div className={cn('font-mono text-sm', c.hits > 0 ? 'text-danger' : 'text-mist-300')}>{c.hits}</div>
                  <div className="text-[9px] uppercase tracking-wider text-mist-400">
                    {c.lastHitAt ? formatRelative(c.lastHitAt, nowTs) : 'no hits'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Audit log */}
        <Card icon={Activity} title="Security audit log" iconClass="text-cyan-glow" right={<span className="font-mono text-[11px] text-mist-400">last {audit.length}</span>}>
          {audit.length === 0 ? (
            <div className="py-6 text-center text-xs text-mist-400">
              No security events recorded yet. Sign-ins, lockouts, trap changes and settings updates will appear here.
            </div>
          ) : (
            <div className="-mx-2 max-h-[26rem] overflow-y-auto">
              <ul className="space-y-1">
                {audit.map((a) => {
                  const meta = AUDIT_ICON[a.action] ?? { icon: Activity, color: 'text-mist-300' };
                  const Icon = meta.icon;
                  return (
                    <li key={a.id} className="flex items-start gap-2.5 rounded-lg px-2 py-2 hover:bg-ink-900/60">
                      <Icon className={cn('mt-0.5 h-3.5 w-3.5 shrink-0', meta.color)} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-mono text-[11px] text-mist-100">{a.action}</span>
                          {a.ip && <span className="font-mono text-[10px] text-mist-400">{a.ip}</span>}
                          <span className="font-mono text-[10px] text-mist-400">{formatRelative(a.at, nowTs)}</span>
                        </div>
                        {a.detail && <div className="mt-0.5 break-words text-[11px] leading-snug text-mist-400">{a.detail}</div>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </Card>
      </div>

      {/* Vault explainer */}
      <Card icon={Vault} title="Encrypted capture vault" iconClass="text-cyan-glow" className="mt-4">
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-mist-100">
              <Fingerprint className="h-3.5 w-3.5 text-cyan-glow" /> Sealed at capture
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-mist-400">
              The moment a stealer submits the decoy form, the decoy identity and secret are encrypted with AES-256-GCM
              (key derived from <span className="font-mono text-mist-200">LIGHTSEC_CAPTURE_KEY</span> or the dashboard
              password) before anything is written to storage or the event log.
            </p>
          </div>
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-mist-100">
              <Lock className="h-3.5 w-3.5 text-signal" /> Masked by default
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-mist-400">
              List views, dashboard JSON and every API return masked values only. Plaintext is decrypted just-in-time
              on the server-rendered dossier page, behind the dashboard lock — it never crosses the wire to a browser
              as JSON.
            </p>
          </div>
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-mist-100">
              <ShieldCheck className="h-3.5 w-3.5 text-ok" /> Dedicated key
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-mist-400">
              Set a separate <span className="font-mono text-mist-200">LIGHTSEC_CAPTURE_KEY</span> in your host environment
              to isolate the vault from the sign-in password. Rotating it makes older captures unreadable rather than
              exposing them.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
