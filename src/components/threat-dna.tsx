import { dnaGradient } from '@/lib/dna';
import type { DnaSegment } from '@/lib/types';
import { cn } from '@/lib/utils';

export function ThreatDna({
  dna,
  height = 10,
  className,
  showLegend = false,
}: {
  dna: DnaSegment[];
  height?: number;
  className?: string;
  showLegend?: boolean;
}) {
  const gradient = dnaGradient(dna);
  const max = Math.max(1, ...dna.map((d) => d.weight));
  return (
    <div className={cn('w-full', className)}>
      <div
        className="w-full rounded-full overflow-hidden relative"
        style={{ height, background: gradient, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.06)' }}
        role="img"
        aria-label={`Threat DNA: ${dna.map((d) => `${d.label} ${Math.round((d.weight / max) * 100)}%`).join(', ')}`}
      >
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(5,7,12,0.55) 0 17px, rgba(5,7,12,0.15) 17px 19px, transparent 19px 26px)',
            mixBlendMode: 'multiply',
          }}
        />
      </div>
      {showLegend && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          {dna.map((seg) => (
            <span key={seg.label} className="inline-flex items-center gap-1.5 text-[11px] text-mist-300">
              <span className="h-2 w-2 rounded-[3px]" style={{ background: seg.color }} />
              {seg.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
