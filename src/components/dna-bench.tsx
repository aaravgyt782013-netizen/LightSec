import { DnaSegment, Dossier } from '@/lib/types';
import { DNA_COLORS } from '@/lib/signals';
import { cn } from '@/lib/utils';

export function dnaSegmentsFromDossiers(dossiers: Dossier[]): DnaSegment[] {
  const counts = new Map<string, { color: string; weight: number }>();
  for (const d of dossiers) {
    for (const seg of d.dna ?? []) {
      if (seg.label === 'Human-like') continue;
      const cur = counts.get(seg.label) ?? { color: seg.color, weight: 0 };
      cur.weight += 1;
      counts.set(seg.label, cur);
    }
  }
  const rows = [...counts.entries()].map(([label, v]) => ({ label, color: v.color, weight: v.weight }));
  if (!rows.length) return [{ label: 'Quiet', color: DNA_COLORS.hygiene, weight: 1 }];
  return rows.sort((a, b) => b.weight - a.weight);
}

export interface StackedBarProps {
  dna: DnaSegment[];
  className?: string;
  height?: number;
}

export function StackedBar({ dna, className, height = 10 }: StackedBarProps) {
  const total = dna.reduce((s, d) => s + d.weight, 0) || 1;
  return (
    <div className={cn('flex w-full overflow-hidden rounded-full bg-ink-800', className)} style={{ height }}>
      {dna.map((seg, i) => (
        <div
          key={`${seg.label}-${i}`}
          className="h-full"
          style={{ width: `${(seg.weight / total) * 100}%`, background: seg.color }}
          title={`${seg.label}: ${seg.weight}`}
        />
      ))}
    </div>
  );
}
