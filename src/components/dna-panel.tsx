import { Activity, Bot, Fingerprint, Gauge, Network, Radar, ShieldAlert, Skull } from 'lucide-react';
import { ThreatDna } from './threat-dna';
import type { DnaSegment } from '@/lib/types';

const FAMILY_ICON: Record<string, React.ComponentType<{ className?: string; size?: number }>> = {
  Automation: Bot,
  Headless: Skull,
  Network: Network,
  Behaviour: Activity,
  Identity: Fingerprint,
  Device: Gauge,
  Hygiene: ShieldAlert,
  'Human-like': ShieldAlert,
};

function pct(value: number, max: number): number {
  if (max <= 0) return 0;
  return Math.round((value / max) * 100);
}

export function DnaPanel({ dna, className }: { dna: DnaSegment[]; className?: string }) {
  const total = dna.reduce((s, d) => s + d.weight, 0);
  const max = Math.max(...dna.map((d) => d.weight), 1);
  return (
    <div className={className}>
      <div className="eyebrow flex items-center gap-1.5">
        <Fingerprint className="h-3.5 w-3.5 text-signal" />
        Threat DNA
      </div>
      <p className="mt-1 text-xs text-mist-400">A compact fingerprint of what kind of attacker this is.</p>

      <div className="mt-4 rounded-2xl border border-ink-700 bg-ink-950/60 p-4">
        <ThreatDna dna={dna} height={16} />
        <div className="mt-4 grid gap-2.5">
          {dna.map((seg) => {
            const Icon = FAMILY_ICON[seg.label] ?? Radar;
            return (
              <div key={seg.label} className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={{ background: `${seg.color}1a`, color: seg.color }}>
                  <Icon size={14} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-mist-200">{seg.label}</span>
                    <span className="font-mono text-[11px] text-mist-400">{total ? pct(seg.weight, total) : 0}%</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-ink-800">
                    <div className="h-full rounded-full" style={{ width: `${Math.max(6, pct(seg.weight, max))}%`, background: seg.color, boxShadow: `0 0 8px ${seg.color}66` }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
