'use client';

import { formatRelative } from '@/lib/utils';

export function TimeAgo({ ts, now, className }: { ts: number; now: number; className?: string }) {
  return (
    <span className={className} suppressHydrationWarning title={new Date(ts).toISOString()}>
      {formatRelative(ts, now)}
    </span>
  );
}

export function useNow(fallback: number): number {
  return fallback;
}
