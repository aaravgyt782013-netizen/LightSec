import { DNA_COLORS } from './signals';
import type { DnaSegment, SignalHit, SignalId } from './types';

const FAMILY: Record<SignalId, { label: string; color: string }> = {
  webdriver: { label: 'Automation', color: DNA_COLORS.automation },
  automation: { label: 'Automation', color: DNA_COLORS.automation },
  headless: { label: 'Headless', color: DNA_COLORS.headless },
  'no-gpu': { label: 'Headless', color: DNA_COLORS.headless },
  'headless-ua': { label: 'Headless', color: DNA_COLORS.headless },
  datacenter: { label: 'Network', color: DNA_COLORS.network },
  proxy: { label: 'Network', color: DNA_COLORS.network },
  tor: { label: 'Network', color: DNA_COLORS.network },
  'foreign-tz': { label: 'Network', color: DNA_COLORS.network },
  framework: { label: 'Behaviour', color: DNA_COLORS.behavior },
  'fast-bot': { label: 'Behaviour', color: DNA_COLORS.behavior },
  'no-mouse': { label: 'Behaviour', color: DNA_COLORS.behavior },
  'first-visit-stealer': { label: 'Behaviour', color: DNA_COLORS.behavior },
  replay: { label: 'Identity', color: DNA_COLORS.identity },
  vm: { label: 'Device', color: DNA_COLORS.device },
  'small-screen': { label: 'Device', color: DNA_COLORS.device },
  'empty-ua': { label: 'Hygiene', color: DNA_COLORS.hygiene },
  'ua-mismatch': { label: 'Identity', color: DNA_COLORS.identity },
  'canvas-mismatch': { label: 'Identity', color: DNA_COLORS.identity },
  'captcha-bypass': { label: 'Behaviour', color: DNA_COLORS.behavior },
  canary: { label: 'Identity', color: DNA_COLORS.identity },
};

/**
 * Turns the list of triggered signals into a compact "threat DNA" barcode:
 * one segment per signal family, sized by weight, ordered by severity.
 */
export function buildDna(signals: SignalHit[]): DnaSegment[] {
  if (!signals.length) {
    return [{ label: 'Human-like', color: DNA_COLORS.hygiene, weight: 1 }];
  }
  const totals = new Map<string, { color: string; weight: number }>();
  for (const hit of signals) {
    const fam = FAMILY[hit.id] ?? { label: 'Other', color: DNA_COLORS.hygiene };
    const cur = totals.get(fam.label) ?? { color: fam.color, weight: 0 };
    cur.weight += hit.weight;
    totals.set(fam.label, cur);
  }
  return [...totals.entries()]
    .map(([label, v]) => ({ label, color: v.color, weight: v.weight }))
    .sort((a, b) => b.weight - a.weight);
}

export function dnaGradient(dna: DnaSegment[]): string {
  const total = dna.reduce((s, d) => s + d.weight, 0) || 1;
  let acc = 0;
  const stops: string[] = [];
  for (const seg of dna) {
    const start = (acc / total) * 100;
    acc += seg.weight;
    const end = (acc / total) * 100;
    stops.push(`${seg.color} ${start.toFixed(1)}% ${end.toFixed(1)}%`);
  }
  return `linear-gradient(90deg, ${stops.join(', ')})`;
}
