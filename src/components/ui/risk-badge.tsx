import { RISK_META } from '@/lib/signals';
import type { Dossier } from '@/lib/types';
import { cn } from '@/lib/utils';

type Level = Dossier['riskLevel'];

export function RiskBadge({
  level,
  score,
  size = 'md',
  className,
}: {
  level: Level;
  score?: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const meta = RISK_META[level];
  const sizing =
    size === 'sm'
      ? 'text-[10px] px-2 py-0.5 gap-1'
      : size === 'lg'
        ? 'text-sm px-3 py-1.5 gap-2'
        : 'text-xs px-2.5 py-1 gap-1.5';
  return (
    <span
      className={cn('inline-flex items-center rounded-full font-mono uppercase tracking-wider font-semibold whitespace-nowrap', sizing, className)}
      style={{ color: meta.color, background: meta.bg, border: `1px solid ${meta.color}33` }}
    >
      <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: meta.color, boxShadow: `0 0 8px ${meta.color}` }} />
      {meta.label}
      {typeof score === 'number' && <span className="opacity-80">· {score}</span>}
    </span>
  );
}

export function riskColors(level: Level): { color: string; bg: string; label: string } {
  const m = RISK_META[level] ?? RISK_META.low;
  return { color: m.color, bg: m.bg, label: m.label };
}
