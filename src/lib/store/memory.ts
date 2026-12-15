import type { AlertConfig, AlertRecord, AuditRecord, Dossier, Trap, TrapEvent } from '../types';
import type { Store } from './types';

interface MemoryState {
  events: TrapEvent[];
  dossiers: Map<string, Dossier>;
  traps: Map<string, Trap>;
  alerts: AlertRecord[];
  ipCounts: Map<string, number>;
  alertConfig: AlertConfig;
  audit: AuditRecord[];
  meta: Map<string, string>;
}

// Kept on globalThis so hot reloads / multiple route bundles share one dataset.
const globalKey = '__lightsec_memory_store__';
const g = globalThis as unknown as Record<string, MemoryState | undefined>;

function state(): MemoryState {
  if (!g[globalKey]) {
    g[globalKey] = {
      events: [],
      dossiers: new Map(),
      traps: new Map(),
      alerts: [],
      ipCounts: new Map(),
      alertConfig: { enabled: true, minRisk: 55 },
      audit: [],
      meta: new Map(),
    };
  }
  return g[globalKey]!;
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export function createMemoryStore(): Store {
  const s = state();
  return {
    kind: 'memory',

    async addEvent(event) {
      s.events.unshift(clone(event));
      if (s.events.length > 3000) s.events.length = 3000;
    },
    async listEvents(limit) {
      return clone(s.events.slice(0, limit));
    },
    async listEventsForDossier(dossierId, limit = 500) {
      return clone(s.events.filter((e) => (e.payload as { dossierId?: string }).dossierId === dossierId).slice(0, limit));
    },
    async countEvents() {
      return s.events.length;
    },

    async addDossier(dossier) {
      s.dossiers.set(dossier.id, clone(dossier));
    },
    async saveDossier(dossier) {
      s.dossiers.set(dossier.id, clone(dossier));
    },
    async getDossier(id) {
      const d = s.dossiers.get(id);
      return d ? clone(d) : null;
    },
    async listDossiers(limit) {
      return clone([...s.dossiers.values()].sort((a, b) => b.createdAt - a.createdAt).slice(0, limit));
    },
    async deleteDossier(id) {
      s.dossiers.delete(id);
    },
    async clearDossiers(onlySimulated) {
      let removed = 0;
      for (const [id, d] of [...s.dossiers.entries()]) {
        if (!onlySimulated || d.meta?.simulated === true) {
          s.dossiers.delete(id);
          removed += 1;
        }
      }
      return removed;
    },
    async findOpenDossier(ipHash, trapId, windowMs) {
      const cutoff = Date.now() - windowMs;
      const found = [...s.dossiers.values()]
        .filter((d) => d.ipHash === ipHash && (d.trapId ?? null) === (trapId ?? null) && d.updatedAt >= cutoff)
        .sort((a, b) => b.updatedAt - a.updatedAt)[0];
      return found ? clone(found) : null;
    },
    async findDossierByFingerprint(fingerprintHash, excludeId) {
      const found = [...s.dossiers.values()]
        .sort((a, b) => b.createdAt - a.createdAt)
        .find((d) => d.meta?.fingerprintHash === fingerprintHash && d.id !== excludeId);
      return found ? clone(found) : null;
    },
    async bumpIpHash(ipHash) {
      const next = (s.ipCounts.get(ipHash) ?? 0) + 1;
      s.ipCounts.set(ipHash, next);
      return next;
    },

    async addTrap(trap) {
      s.traps.set(trap.id, clone(trap));
    },
    async saveTrap(trap) {
      s.traps.set(trap.id, clone(trap));
    },
    async getTrap(id) {
      const t = s.traps.get(id);
      return t ? clone(t) : null;
    },
    async getTrapBySlug(slug) {
      const t = [...s.traps.values()].find((x) => x.slug === slug);
      return t ? clone(t) : null;
    },
    async listTraps() {
      return clone([...s.traps.values()].sort((a, b) => b.createdAt - a.createdAt));
    },
    async deleteTrap(id) {
      s.traps.delete(id);
    },

    async getAlertConfig() {
      return clone(s.alertConfig);
    },
    async setAlertConfig(config) {
      s.alertConfig = clone(config);
    },
    async addAlert(alert) {
      s.alerts.unshift(clone(alert));
      if (s.alerts.length > 200) s.alerts.length = 200;
    },
    async listAlerts(limit) {
      return clone(s.alerts.slice(0, limit));
    },

    async addAudit(record) {
      s.audit.unshift(clone(record));
      if (s.audit.length > 600) s.audit.length = 600;
    },
    async listAudit(limit, cap = 500) {
      return clone(s.audit.slice(0, Math.min(limit, cap)));
    },
    async getMeta(key) {
      return s.meta.get(key) ?? null;
    },
    async setMeta(key, value) {
      s.meta.set(key, value);
    },
  };
}
