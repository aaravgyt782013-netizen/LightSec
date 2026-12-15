import { cn } from '@/lib/utils';

export function LogoMark({ size = 30, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={cn('shrink-0', className)} aria-hidden="true">
      <defs>
        <linearGradient id="ls-mark-g" x1="6" y1="4" x2="34" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#d9ff7a" />
          <stop offset="0.55" stopColor="#b8f03d" />
          <stop offset="1" stopColor="#3dd6f5" />
        </linearGradient>
      </defs>
      <path
        d="M20 2.6 34.6 8v11.4c0 8.6-5.7 15.3-14.6 18-8.9-2.7-14.6-9.4-14.6-18V8L20 2.6Z"
        stroke="url(#ls-mark-g)"
        strokeWidth="2.1"
        fill="rgba(184,240,61,0.06)"
      />
      <path d="M13.2 20.6h13.6M20 13.8v13.6" stroke="url(#ls-mark-g)" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="20" cy="20" r="4.4" stroke="#05070c" strokeWidth="3.2" fill="none" />
      <circle cx="20" cy="20" r="4.4" stroke="url(#ls-mark-g)" strokeWidth="2.1" fill="none" />
      <circle cx="20" cy="20" r="1.2" fill="#b8f03d" />
    </svg>
  );
}

export function Logo({ size = 30, className, compact = false }: { size?: number; className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark size={size} />
      {!compact && (
        <span className="text-[1.08rem] font-semibold tracking-tight text-mist-100">
          Light<span className="text-signal">Sec</span>
        </span>
      )}
    </span>
  );
}
