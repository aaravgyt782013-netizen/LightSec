import { RISK_META } from '@/lib/signals';
import type { Dossier } from '@/lib/types';
import { cn } from '@/lib/utils';

export function RiskRing({
  score,
  level,
  size = 120,
  stroke = 9,
  className,
  showLabel = true,
}: {
  score: number;
  level: Dossier['riskLevel'];
  size?: number;
  stroke?: number;
  className?: string;
  showLabel?: boolean;
}) {
  const meta = RISK_META[level] ?? RISK_META.low;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, score));
  const dash = (clamped / 100) * c;
  const uid = `rr-${level}-${Math.round(score)}-${size}`;

  return (
    <div className={cn('relative inline-flex shrink-0 items-center justify-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <defs>
          <linearGradient id={uid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={meta.color} stopOpacity="0.55" />
            <stop offset="100%" stopColor={meta.color} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(51,64,95,0.55)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${uid})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c - dash}`}
          style={{ filter: `drop-shadow(0 0 6px ${meta.color}66)`, transition: 'stroke-dasharray 0.6s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-[1.7em] font-semibold leading-none tracking-tight" style={{ fontSize: size * 0.24, color: meta.color }}>
          {Math.round(score)}
        </span>
        {showLabel && (
          <span className="mt-1 font-mono uppercase tracking-[0.14em] text-mist-400" style={{ fontSize: Math.max(8, size * 0.075) }}>
            {meta.label}
          </span>
        )}
      </div>
    </div>
  );
}
