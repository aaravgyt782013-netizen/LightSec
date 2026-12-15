'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export function AutoRefresh({ intervalMs = 8000, enabled = true }: { intervalMs?: number; enabled?: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!enabled) return;
    let id: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (id) return;
      id = setInterval(() => {
        if (document.visibilityState === 'visible') router.refresh();
      }, intervalMs);
    };
    const stop = () => {
      if (id) {
        clearInterval(id);
        id = null;
      }
    };
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        router.refresh();
        start();
      } else stop();
    };
    start();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [router, intervalMs, enabled]);
  return null;
}

export function LiveBadge({ label = 'Live', enabled = true }: { label?: string; enabled?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-ink-600 bg-ink-900/70 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-mist-300">
      <span className={`relative flex h-1.5 w-1.5 ${enabled ? '' : 'opacity-40'}`}>
        {enabled && <span className="absolute inline-flex h-full w-full animate-ping-slow rounded-full bg-signal opacity-70" />}
        <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${enabled ? 'bg-signal' : 'bg-mist-400'}`} />
      </span>
      {label}
    </span>
  );
}

export function RefreshButton({ className, label = 'Refresh' }: { className?: string; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={className ?? 'btn btn-ghost btn-sm'}
      disabled={busy}
      onClick={() => {
        setBusy(true);
        router.refresh();
        setTimeout(() => setBusy(false), 600);
      }}
    >
      <svg className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 12a9 9 0 1 1-2.64-6.36" />
        <path d="M21 3v6h-6" />
      </svg>
      {label}
    </button>
  );
}
