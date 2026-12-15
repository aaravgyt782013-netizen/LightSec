'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { ArrowLeft, KeyRound, Loader2, Lock, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { LogoMark } from '@/components/logo';

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || 'Incorrect password');
      const next = params.get('next');
      router.replace(next && next.startsWith('/app') ? next : '/app');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in');
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <div className="pointer-events-none absolute inset-0 -z-10 grid-bg [mask-image:radial-gradient(ellipse_60%_55%_at_50%_40%,#000,transparent)]" />
      <div className="pointer-events-none absolute left-1/2 top-[-10rem] -z-10 h-[28rem] w-[40rem] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(184,240,61,0.10),transparent_65%)]" />
      <div className="panel w-full max-w-sm p-7">
        <div className="flex flex-col items-center text-center">
          <LogoMark size={42} />
          <h1 className="mt-4 text-xl font-semibold tracking-tight">Dashboard locked</h1>
          <p className="mt-1.5 text-xs leading-relaxed text-mist-400">
            Enter the dashboard password configured for this LightSec deployment.
          </p>
        </div>

        <form onSubmit={submit} className="mt-6 space-y-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-mist-200">Dashboard password</span>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-mist-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input pl-9"
                placeholder="••••••••••••"
                autoFocus
                autoComplete="current-password"
              />
            </div>
          </label>
          {error && <p className="text-xs text-[#ffb3c1]">{error}</p>}
          <button type="submit" disabled={busy || !password} className="btn btn-primary w-full justify-center">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            Unlock dashboard
          </button>
        </form>

        <div className="mt-5 flex items-start gap-2 rounded-xl border border-ink-700 bg-ink-950/50 px-3 py-2.5 text-[11px] leading-relaxed text-mist-400">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-signal" />
          <span>This lock is enabled by the <code className="font-mono text-[10px] text-mist-200">LIGHTSEC_DASHBOARD_PASSWORD</code> environment variable. Trap links and the ingest endpoint still work for visitors.</span>
        </div>

        <Link href="/" className="mt-5 inline-flex items-center gap-1.5 text-xs text-mist-400 transition-colors hover:text-mist-100">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to LightSec
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-mist-400">Loading…</div>}>
      <LoginForm />
    </Suspense>
  );
}
