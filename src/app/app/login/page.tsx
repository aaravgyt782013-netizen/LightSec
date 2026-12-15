import Link from 'next/link';
import { ArrowLeft, KeyRound, Lock, ShieldCheck, Smartphone } from 'lucide-react';
import { authEnabled, authMethods } from '@/lib/auth';
import { LogoMark } from '@/components/logo';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Locked', robots: { index: false, follow: false } };

/**
 * Dashboard sign-in page.
 *
 * Deliberately a server-rendered HTML form: it posts straight to
 * /api/auth/login (which speaks both form and JSON) and the route answers with
 * a 303 redirect + cookie. That means sign-in works even if client-side
 * JavaScript fails to load or hydrate — the failure mode that can make a
 * client-only login feel "broken". A tiny inline script adds the spinner and
 * an optional JSON fallback.
 */

const ERRORS: Record<string, string> = {
  invalid: 'Incorrect password. Check LIGHTSEC_DASHBOARD_PASSWORD in your host environment.',
  locked: 'Too many failed attempts — this IP is temporarily locked. Wait a minute and try again.',
  totp: 'Invalid or missing authenticator code.',
  link: 'That sign-in link is invalid or has expired. Open a fresh one from Settings, or use the password below.',
};

function safeNext(raw: string | string[] | undefined): string {
  const value = typeof raw === 'string' ? raw : '';
  if (!value.startsWith('/app') || value.startsWith('//') || value.includes('\\')) return '/app';
  return value;
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const errorKey = typeof params.error === 'string' ? params.error : null;
  const error = errorKey ? ERRORS[errorKey] ?? 'Could not sign in. Try again.' : null;
  const locked = authEnabled();
  const methods = authMethods();
  const totp = locked && methods.totp;

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <div className="pointer-events-none absolute inset-0 -z-10 grid-bg [mask-image:radial-gradient(ellipse_60%_55%_at_50%_40%,#000,transparent)]" />
      <div className="pointer-events-none absolute left-1/2 top-[-10rem] -z-10 h-[28rem] w-[40rem] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(184,240,61,0.10),transparent_65%)]" />
      <div className="panel w-full max-w-sm p-7">
        <div className="flex flex-col items-center text-center">
          <LogoMark size={42} />
          <h1 className="mt-4 text-xl font-semibold tracking-tight">{locked ? 'Dashboard locked' : 'Dashboard'}</h1>
          <p className="mt-1.5 text-xs leading-relaxed text-mist-400">
            {locked
              ? 'Enter the dashboard password configured for this LightSec deployment.'
              : 'The dashboard lock is not enabled on this deployment — open the dashboard directly.'}
          </p>
        </div>

        {locked ? (
          <form method="post" action="/api/auth/login" className="mt-6 space-y-3" autoComplete="off">
            <input type="hidden" name="next" value={next} />
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-mist-200">Dashboard password</span>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-mist-400" />
                <input
                  type="password"
                  name="password"
                  className="input pl-9"
                  placeholder="••••••••••••"
                  autoFocus
                  required
                  autoComplete="current-password"
                  spellCheck={false}
                  autoCapitalize="none"
                />
              </div>
            </label>
            {totp && (
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-mist-200">Authenticator code (2FA)</span>
                <div className="relative">
                  <Smartphone className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-mist-400" />
                  <input
                    type="text"
                    name="totp"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    className="input pl-9 font-mono tracking-[0.3em]"
                    placeholder="000000"
                    required
                    autoComplete="one-time-code"
                  />
                </div>
              </label>
            )}
            {error && (
              <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-[#ffb3c1]" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="btn btn-primary w-full justify-center" data-ls-submit>
              <KeyRound className="h-4 w-4" />
              Unlock dashboard
            </button>
          </form>
        ) : (
          <Link href={next} className="btn btn-primary mt-6 w-full justify-center">
            <KeyRound className="h-4 w-4" />
            Open dashboard
          </Link>
        )}

        <div className="mt-5 flex items-start gap-2 rounded-xl border border-ink-700 bg-ink-950/50 px-3 py-2.5 text-[11px] leading-relaxed text-mist-400">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-signal" />
          <span>
            {methods.totp ? 'Two-factor sign-in is active. ' : ''}
            This lock is enabled by the <code className="font-mono text-[10px] text-mist-200">LIGHTSEC_DASHBOARD_PASSWORD</code>{' '}
            (or <code className="font-mono text-[10px] text-mist-200">…_HASH</code>) environment variable. Trap links and the ingest endpoint
            stay public for visitors.
          </span>
        </div>

        <Link href="/" className="mt-5 inline-flex items-center gap-1.5 text-xs text-mist-400 transition-colors hover:text-mist-100">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to LightSec
        </Link>
      </div>
    </div>
  );
}
