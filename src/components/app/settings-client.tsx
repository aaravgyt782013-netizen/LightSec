'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  Database,
  Info,
  Loader2,
  KeyRound,
  Save,
  Shield,
  TestTube2,
  Trash2,
  Webhook,
} from 'lucide-react';
import type { AlertConfig, AlertRecord } from '@/lib/types';
import { cn, formatRelative } from '@/lib/utils';

export function SettingsClient({
  initialConfig,
  alerts,
  storage,
  now,
  simulatedCount,
  totalDossiers,
}: {
  initialConfig: AlertConfig;
  alerts: AlertRecord[];
  storage: string;
  now: number;
  simulatedCount: number;
  totalDossiers: number;
}) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(initialConfig.enabled !== false);
  const [webhookUrl, setWebhookUrl] = useState(initialConfig.webhookUrl ?? '');
  const [webhookSecret, setWebhookSecret] = useState(initialConfig.webhookSecret ?? '');
  const [minRisk, setMinRisk] = useState(initialConfig.minRisk ?? 55);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [clearing, setClearing] = useState(false);
  const [clearResult, setClearResult] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch('/api/alerts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled, webhookUrl: webhookUrl.trim(), minRisk, webhookSecret: webhookSecret.trim() }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || 'Could not save settings');
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save settings');
    } finally {
      setSaving(false);
    }
  }

  async function sendTest() {
    if (!webhookUrl.trim()) {
      setTestResult({ ok: false, message: 'Add a webhook URL first.' });
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch(webhookUrl.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: '🧪 LightSec test alert — your webhook is connected. You will be pinged here when a stealer hits a trap.',
          test: true,
        }),
        mode: 'no-cors',
      });
      setTestResult({ ok: true, message: res.type === 'opaque' ? 'Test sent — check your webhook receiver.' : 'Test sent.' });
    } catch {
      setTestResult({ ok: false, message: 'Could not reach the webhook from this browser (CORS or offline). It may still work server-side.' });
    } finally {
      setTesting(false);
    }
  }

  async function clearSimulated() {
    if (!window.confirm(`Delete ${simulatedCount} simulated dossier${simulatedCount === 1 ? '' : 's'}? Real captures stay.`)) return;
    setClearing(true);
    setClearResult(null);
    try {
      const res = await fetch('/api/dossiers/clear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ onlySimulated: true }),
      });
      const json = (await res.json()) as { ok: boolean; removed?: number };
      setClearResult(json.ok ? `Removed ${json.removed ?? 0} simulated dossiers.` : 'Could not clear dossiers.');
      router.refresh();
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div>
        <div className="eyebrow flex items-center gap-2">
          <Bell className="h-3.5 w-3.5 text-signal" />
          Configuration
        </div>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Alerts & settings</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-mist-400">
          Decide when LightSec should ping you and where. A webhook is any URL that accepts a JSON POST — a Discord or
          Slack webhook, a Zapier hook, or your own server.
        </p>
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <form onSubmit={save} className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-ink-700/80 px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-mist-100">
              <Webhook className="h-4 w-4 text-signal" />
              Alert rules
            </h2>
            <label className="inline-flex cursor-pointer items-center gap-2.5">
              <span className="text-xs text-mist-300">{enabled ? 'Enabled' : 'Disabled'}</span>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                onClick={() => setEnabled((v) => !v)}
                className={cn('relative h-6 w-11 rounded-full border transition-colors', enabled ? 'border-signal/60 bg-signal/25' : 'border-ink-600 bg-ink-800')}
              >
                <span className={cn('absolute top-0.5 h-4.5 w-4.5 rounded-full transition-all', enabled ? 'left-[1.35rem] bg-signal' : 'left-0.5 bg-mist-400')} style={{ width: 18, height: 18 }} />
              </button>
            </label>
          </div>

          <div className="space-y-5 p-5">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-mist-200">Alert threshold</label>
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={minRisk}
                  onChange={(e) => setMinRisk(Number(e.target.value))}
                  className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-ink-700 accent-[#b8f03d]"
                  style={{ accentColor: '#b8f03d' }}
                />
                <div className="w-16 rounded-lg border border-ink-600 bg-ink-950/70 py-1.5 text-center font-mono text-sm" style={{ color: minRisk >= 80 ? '#f43f5e' : minRisk >= 55 ? '#fb923c' : minRisk >= 30 ? '#fbbf24' : '#34d399' }}>
                  {minRisk}
                </div>
              </div>
              <div className="mt-2 flex justify-between font-mono text-[10px] uppercase tracking-wider text-mist-400">
                <span>low (30)</span>
                <span>high (55)</span>
                <span>critical (80)</span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-mist-400">
                You’ll be alerted when a dossier’s risk score reaches {minRisk} or higher. The default of 55 catches
                confident stealers without pinging you for every curious human.
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-mist-200">Webhook URL</label>
              <input
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                className="input font-mono text-xs"
                placeholder="https://discord.com/api/webhooks/… or https://your-server.com/hook"
                type="url"
                autoComplete="off"
              />
              <p className="mt-1.5 text-[11px] leading-relaxed text-mist-400">
                LightSec POSTs a JSON body with the dossier summary, risk, IP, location and signals whenever a new
                high-risk dossier lands. Leave empty to be alerted in the dashboard only.
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <button type="button" onClick={sendTest} disabled={testing} className="btn btn-ghost btn-sm">
                  {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <TestTube2 className="h-3.5 w-3.5" />}
                  Send test alert
                </button>
                {testResult && (
                  <span className={cn('text-[11px]', testResult.ok ? 'text-mist-300' : 'text-[#ffb3c1]')}>{testResult.message}</span>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-mist-200">
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-violet-glow" />
                  Webhook signing secret (optional)
                </span>
              </label>
              <input
                value={webhookSecret}
                onChange={(e) => setWebhookSecret(e.target.value)}
                className="input font-mono text-xs"
                placeholder="long random string — enables X-LightSec-Signature"
                type="text"
                autoComplete="off"
                spellCheck={false}
              />
              <p className="mt-1.5 text-[11px] leading-relaxed text-mist-400">
                When set, every alert delivery includes{' '}
                <code className="font-mono text-[10px] text-mist-200">X-LightSec-Signature: sha256=&lt;hmac&gt;</code> —
                an HMAC-SHA256 of the raw body keyed with this secret, so your receiver can verify the alert really
                came from LightSec. Also sent as{' '}
                <code className="font-mono text-[10px] text-mist-200">X-LightSec-Timestamp</code>.
              </p>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs text-[#ffb3c1]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {error}
              </div>
            )}

            <div className="flex items-center gap-3">
              <button type="submit" disabled={saving} className="btn btn-primary">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
                {saved ? 'Saved' : saving ? 'Saving…' : 'Save alert settings'}
              </button>
              {saved && <span className="text-xs text-ok">Alert settings updated.</span>}
            </div>
          </div>
        </form>

        <div className="space-y-4">
          {/* Storage */}
          <section className="panel p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-mist-100">
              <Database className="h-4 w-4 text-cyan-glow" />
              Data storage
            </h2>
            <div className="mt-3 space-y-2.5 text-xs text-mist-400">
              <div className="flex items-center justify-between rounded-xl border border-ink-700 bg-ink-950/50 px-3.5 py-2.5">
                <span>Active backend</span>
                <span className="chip">{storage === 'kv' ? 'Vercel KV / Redis' : storage === 'sqlite' ? 'SQLite (local)' : 'In-memory'}</span>
              </div>
              <p className="leading-relaxed">
                {storage === 'kv'
                  ? 'Dossiers and traps are stored durably in your Vercel KV / Upstash Redis store.'
                  : storage === 'sqlite'
                    ? 'Dossiers and traps are stored in a local SQLite file (./data/lightsec.db).'
                    : 'This host has no persistent disk, so data lives in memory and resets on cold start. Add a Vercel KV (Upstash) store to persist dossiers and traps across deployments.'}
              </p>
            </div>
          </section>

          {/* Cleanup */}
          <section className="panel p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-mist-100">
              <Trash2 className="h-4 w-4 text-danger" />
              Clean up
            </h2>
            <div className="mt-3 space-y-3 text-xs text-mist-400">
              <div className="flex items-center justify-between rounded-xl border border-ink-700 bg-ink-950/50 px-3.5 py-2.5">
                <span>Dossiers stored</span>
                <span className="font-mono text-mist-200">{totalDossiers}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-ink-700 bg-ink-950/50 px-3.5 py-2.5">
                <span>Simulated dossiers</span>
                <span className="font-mono text-mist-200">{simulatedCount}</span>
              </div>
              <button type="button" onClick={clearSimulated} disabled={clearing || simulatedCount === 0} className="btn btn-ghost btn-sm w-full justify-center">
                {clearing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                Clear simulated dossiers
              </button>
              {clearResult && <p className="text-[11px] text-mist-300">{clearResult}</p>}
            </div>
          </section>

          {/* Note */}
          <section className="panel p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-mist-100">
              <Shield className="h-4 w-4 text-signal" />
              Good to know
            </h2>
            <ul className="mt-3 space-y-2 text-[11px] leading-relaxed text-mist-400">
              <li className="flex gap-2"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mist-400" /> Traps never contact the real social network and never verify a real password.</li>
              <li className="flex gap-2"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mist-400" /> Risk scores are heuristics; a dossier is evidence to investigate, not a legal verdict.</li>
              <li className="flex gap-2"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mist-400" /> Only plant traps for accounts you own, and follow the laws of your jurisdiction.</li>
            </ul>
          </section>
        </div>
      </div>

      {/* Alert history */}
      <section className="panel mt-4 overflow-hidden">
        <div className="flex items-center justify-between border-b border-ink-700/80 px-5 py-3.5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-mist-100">
            <Bell className="h-4 w-4 text-signal" />
            Recent alerts
          </h2>
          <span className="font-mono text-[11px] text-mist-400">{alerts.length} sent</span>
        </div>
        {alerts.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-mist-400">No alerts have fired yet. Run the simulator with a threshold of 55+ to see one.</div>
        ) : (
          <div className="divide-y divide-ink-800">
            {alerts.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div className="flex items-center gap-3">
                  <span className={cn('flex h-7 w-7 items-center justify-center rounded-lg', a.ok ? 'bg-ok/10 text-ok' : 'bg-ink-800 text-mist-300')}>
                    {a.ok ? <Check className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />}
                  </span>
                  <div>
                    <div className="text-xs text-mist-100">
                      Dossier <span className="font-mono">{a.dossierId}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-mist-400">
                      {a.channel === 'webhook' ? 'Webhook delivery' : 'Dashboard alert'} · {a.ok ? 'delivered' : a.detail || 'logged'}
                      {a.detail && a.ok ? ` · ${a.detail}` : ''}
                    </div>
                  </div>
                </div>
                <span className="font-mono text-[11px] text-mist-400">{formatRelative(a.at, now)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
