import { listAudit } from './audit';
import { CANARIES } from './canary';
import { SIGNALS } from './signals';
import type { Store } from './store';
import type {
  CountryCount,
  DailyCount,
  DashboardData,
  Dossier,
  DossierDetail,
  Stats,
  Trap,
  TrapEvent,
  TrapWithStats,
} from './types';
import { maskDossier, vaultStats } from './vault';

function dayKey(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

export async function getDashboardData(store: Store, opts?: { dossierLimit?: number; eventLimit?: number }): Promise<DashboardData> {
  const dossierLimit = opts?.dossierLimit ?? 400;
  const eventLimit = opts?.eventLimit ?? 120;
  const [traps, dossiers, recentEvents, totalEvents, audit] = await Promise.all([
    store.listTraps(),
    store.listDossiers(dossierLimit),
    store.listEvents(eventLimit),
    store.countEvents(),
    listAudit(store, 60),
  ]);
  const now = Date.now();

  // ---- Stats ----
  const totalDossiers = dossiers.length;
  const totalSubmissions = dossiers.filter((d) => d.submitted).length;
  const activeTraps = traps.filter((t) => t.active).length;
  const highRiskDossiers = dossiers.filter((d) => d.riskScore >= 55).length;
  const uniqueAttackers = new Set(dossiers.map((d) => d.ipHash)).size;
  const avgRisk = totalDossiers ? Math.round(dossiers.reduce((s, d) => s + d.riskScore, 0) / totalDossiers) : 0;
  const dossiers24h = dossiers.filter((d) => now - d.createdAt <= 24 * 60 * 60 * 1000).length;

  // Countries
  const countryMap = new Map<string, CountryCount>();
  for (const d of dossiers) {
    const code = (d.geo.countryCode || '').toUpperCase() || 'XX';
    const cur = countryMap.get(code) ?? {
      country: code === 'XX' ? 'Unknown' : d.geo.country || code,
      countryCode: code === 'XX' ? '' : code,
      count: 0,
    };
    cur.count += 1;
    countryMap.set(code, cur);
  }
  const topCountries = [...countryMap.values()].sort((a, b) => b.count - a.count).slice(0, 8);

  // Daily buckets (last 14 days, UTC)
  const daily: DailyCount[] = [];
  for (let i = 13; i >= 0; i--) {
    const ts = now - i * 24 * 60 * 60 * 1000;
    daily.push({ day: dayKey(ts), visits: 0, submissions: 0, dossiers: 0 });
  }
  const dailyIndex = new Map(daily.map((d) => [d.day, d]));
  for (const d of dossiers) {
    const bucket = dailyIndex.get(dayKey(d.createdAt));
    if (bucket) {
      bucket.dossiers += 1;
      if (d.submitted) bucket.submissions += 1;
    }
  }
  for (const e of recentEvents) {
    if (e.type !== 'visit') continue;
    const bucket = dailyIndex.get(dayKey(e.at));
    if (bucket) bucket.visits += 1;
  }

  // DNA family breakdown across dossiers
  const dnaMap = new Map<string, { label: string; color: string; value: number }>();
  for (const d of dossiers) {
    for (const seg of d.dna ?? []) {
      if (seg.label === 'Human-like') continue;
      const cur = dnaMap.get(seg.label) ?? { label: seg.label, color: seg.color, value: 0 };
      cur.value += 1;
      dnaMap.set(seg.label, cur);
    }
  }
  const dnaBreakdown = [...dnaMap.values()].sort((a, b) => b.value - a.value);

  // Top signals
  const sigMap = new Map<string, number>();
  for (const d of dossiers) {
    for (const s of d.signals ?? []) sigMap.set(s.id, (sigMap.get(s.id) ?? 0) + 1);
  }
  const topSignals = [...sigMap.entries()]
    .map(([id, count]) => ({ id, label: SIGNALS[id as keyof typeof SIGNALS]?.label ?? id, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const stats: Stats = {
    totalDossiers,
    totalEvents,
    totalSubmissions,
    activeTraps,
    highRiskDossiers,
    uniqueAttackers,
    avgRisk,
    dossiers24h,
    topCountries,
    daily,
    dnaBreakdown,
    topSignals,
  };

  // ---- Traps with stats ----
  const trapStats = new Map<string, TrapWithStats>();
  for (const t of traps) {
    trapStats.set(t.id, { ...t, hits: 0, dossiers: 0, lastHitAt: null, topRisk: 0, lastRiskLevel: null });
  }
  for (const d of dossiers) {
    if (!d.trapId) continue;
    const entry = trapStats.get(d.trapId);
    if (!entry) continue;
    entry.dossiers += 1;
    entry.hits += d.eventCount;
    if (!entry.lastHitAt || d.updatedAt > entry.lastHitAt) {
      entry.lastHitAt = d.updatedAt;
      entry.lastRiskLevel = d.riskLevel;
    }
    if (d.riskScore > entry.topRisk) entry.topRisk = d.riskScore;
  }
  const trapsWithStats = [...trapStats.values()].sort((a, b) => (b.lastHitAt ?? b.createdAt) - (a.lastHitAt ?? a.createdAt));

  // Canary trap hit stats
  const canaries = CANARIES.map((c) => {
    const trap = traps.find((t) => t.slug === c.token);
    return {
      key: c.key,
      label: c.label,
      placement: c.placement,
      path: `/c/${c.key}`,
      hits: trap ? trap.views + trap.submissions || 0 : 0,
      lastHitAt: trap && trapStats.get(trap.id)?.lastHitAt ? trapStats.get(trap.id)!.lastHitAt : null,
    };
  });

  const sorted = dossiers.sort((a, b) => b.createdAt - a.createdAt);

  return {
    stats,
    traps: trapsWithStats,
    // Dashboard payloads are JSON-serialised: captured credentials are masked here and
    // only revealed on the server-rendered dossier page behind the dashboard lock.
    dossiers: sorted.map(maskDossier),
    recentEvents: recentEvents.map(stripEventCredentials),
    storage: store.kind,
    now,
    vault: vaultStats(dossiers),
    canaries,
    audit,
  };
}

/** Removes any credential material from an event payload before it is serialised to JSON. */
function stripEventCredentials(event: TrapEvent): TrapEvent {
  const p = { ...(event.payload ?? {}) } as Record<string, unknown>;
  let touched = false;
  for (const key of ['secret', 'password', 'pass']) {
    if (typeof p[key] === 'string' && p[key] !== '••••••••') {
      p[key] = '••••••••';
      touched = true;
    }
  }
  if (typeof p.via === 'string' && p.via.startsWith('enc.')) {
    p.identity = '••••••••';
    touched = true;
  }
  if (typeof p.identity === 'string' && p.identity.length > 0 && /^enc\.v1\./.test(p.identity)) {
    p.identity = '••••••••';
    touched = true;
  }
  return touched ? { ...event, payload: p } : event;
}

export async function getDossierDetail(store: Store, id: string): Promise<DossierDetail | null> {
  const dossier = await store.getDossier(id);
  if (!dossier) return null;
  const [events, trap, all] = await Promise.all([
    store.listEventsForDossier(id, 300),
    dossier.trapId ? store.getTrap(dossier.trapId) : Promise.resolve(null),
    store.listDossiers(200),
  ]);

  const fp = dossier.meta?.fingerprintHash;
  const relatedIps = [
    ...new Set(
      all
        .filter((d) => d.id !== dossier.id && (d.ipHash === dossier.ipHash || (fp && d.meta?.fingerprintHash === fp)))
        .map((d) => d.ip),
    ),
  ].slice(0, 8);

  const timeline = [...events]
    .sort((a, b) => a.at - b.at)
    .map((e) => {
      const d = e.payload as Record<string, unknown>;
      let summary: string = e.type;
      switch (e.type) {
        case 'visit':
          summary = `Loaded trap (${String(d.channel ?? 'page')})`;
          break;
        case 'submit':
          summary = `Submitted decoy credentials${d.via === 'direct-post' ? ' via direct POST' : ''}`;
          break;
        case 'mousemove':
          summary = `Pointer activity ×${String(d.count ?? 1)}`;
          break;
        case 'click':
          summary = 'Clicked on decoy page';
          break;
        case 'heartbeat':
          summary = `Heartbeat · ${Math.round(Number(d.elapsedMs ?? 0) / 1000)}s on page`;
          break;
        case 'leave':
          summary = `Left page after ${Math.round(Number(d.elapsedMs ?? 0) / 1000)}s`;
          break;
        default:
          break;
      }
      return { at: e.at, type: e.type, summary };
    });

  return { dossier, events: events.map(stripEventCredentials), trap, relatedIps, timeline };
}

export async function listTrapsWithStats(store: Store): Promise<TrapWithStats[]> {
  const data = await getDashboardData(store, { dossierLimit: 400, eventLimit: 0 });
  return data.traps;
}

export function trapDisplayUrl(baseUrl: string, trap: Pick<Trap, 'slug'>): string {
  return `${baseUrl.replace(/\/$/, '')}/r/${trap.slug}`;
}
