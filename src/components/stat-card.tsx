import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function StatCard({
  label,
  value,
  hint,
  icon,
  accent = '#b8f03d',
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  accent?: string;
  className?: string;
}) {
  return (
    <div className={cn('panel panel-hover relative overflow-hidden p-4', className)}>
      <div
        className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-25 blur-2xl"
        style={{ background: accent }}
      />
      <div className="flex items-start justify-between gap-3">
        <div className="eyebrow">{label}</div>
        {icon && (
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-ink-600 bg-ink-900/70" style={{ color: accent }}>
            {icon}
          </span>
        )}
      </div>
      <div className="mt-2 font-mono text-[1.75rem] font-semibold leading-none tracking-tight text-mist-100">{value}</div>
      {hint && <div className="mt-2 text-xs text-mist-400">{hint}</div>}
    </div>
  );
}
