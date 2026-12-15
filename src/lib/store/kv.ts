import type { AlertConfig, AlertRecord, AuditRecord, Dossier, Trap, TrapEvent } from '../types';
import type { Store } from './types';

/**
 * Durable serverless store backed by a Redis REST endpoint (Upstash / Vercel KV).
 * Works from any Vercel region without a persistent filesystem.
 */

type KvCommand = (string | number)[];

interface KvEnv {
  url: string;
  token: string;
}

export function kvEnv(): KvEnv | null {
  const url =
    process.env.KV_REST_API_URL ||
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.LIGHTSEC_KV_URL ||
    '';
  const token =
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.LIGHTSEC_KV_TOKEN ||
    '';
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ''), token };
}

const K = {
  events: 'ls:events',
  eventsDossier: (id: string) => `ls:ev:d:${id}`,
  totalEvents: 'ls:counters:events',
  dossier: (id: string) => `ls:d:${id}`,
  dossierIndex: 'ls:dossiers',
  openDossier: (ipHash: string, trapId: string | null) => `ls:open:${ipHash}:${trapId ?? 'none'}`,
  fingerprint: (fp: string) => `ls:fp:${fp}`,
  ipCounts: 'ls:ipcounts',
  traps: 'ls:traps',
  trapSlugs: 'ls:trap:slugs',
  alerts: 'ls:alerts',
  alertConfig: 'ls:alertconfig',
  audit: 'ls:audit',
  meta: (key: string) => `ls:meta:${key}`,
};

const DOSSIER_TTL_SECONDS = 60 * 60 * 24 * 90; // 90 days
const OPEN_WINDOW_SECONDS = 60 * 30; // 30 minutes
const FP_TTL_SECONDS = 60 * 60 * 24 * 30;

export function createKvStore(env: KvEnv): Store {
  async function pipeline(commands: KvCommand[]): Promise<unknown[]> {
    if (!commands.length) return [];
    const res = await fetch(`${env.url}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(commands),
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`KV pipeline failed: ${res.status} ${await res.text().catch(() => '')}`.slice(0, 300));
    }
    const data = (await res.json()) as Array<{ result?: unknown; error?: string }>;
    return data.map((d) => {
      if (d.error) throw new Error(`KV error: ${d.error}`);
      return d.result;
    });
  }

  async function cmd(command: KvCommand): Promise<unknown> {
    const [result] = await pipeline([command]);
    return result;
  }

  function parseDossier(raw: unknown): Dossier | null {
    if (typeof raw !== 'string' || !raw) return null;
    try {
      return JSON.parse(raw) as Dossier;
    } catch {
      return null;
    }
  }

  return {
    kind: 'kv',

    async addEvent(event) {
      const commands: KvCommand[] = [
        ['LPUSH', K.events, JSON.stringify(event)],
        ['LTRIM', K.events, 0, 2999],
        ['INCR', K.totalEvents],
      ];
      const dossierId = (event.payload as { dossierId?: string }).dossierId;
      if (dossierId) {
        commands.push(['LPUSH', K.eventsDossier(dossierId), JSON.stringify(event)]);
        commands.push(['LTRIM', K.eventsDossier(dossierId), 0, 499]);
      }
      await pipeline(commands);
    },

    async listEvents(limit) {
      const raw = await cmd(['LRANGE', K.events, 0, Math.max(0, limit - 1)]);
      return (Array.isArray(raw) ? raw : [])
        .map((r) => {
          try {
            return JSON.parse(String(r)) as TrapEvent;
          } catch {
            return null;
          }
        })
        .filter(Boolean) as TrapEvent[];
    },

    async listEventsForDossier(dossierId, limit = 500) {
      const raw = await cmd(['LRANGE', K.eventsDossier(dossierId), 0, Math.max(0, limit - 1)]);
      return (Array.isArray(raw) ? raw : [])
        .map((r) => {
          try {
            return JSON.parse(String(r)) as TrapEvent;
          } catch {
            return null;
          }
        })
        .filter(Boolean)
        .reverse() as TrapEvent[];
    },

    async countEvents() {
      const n = await cmd(['GET', K.totalEvents]);
      return Number(n ?? 0);
    },

    async addDossier(dossier) {
      await this.saveDossier(dossier);
    },

    async saveDossier(dossier) {
      await pipeline([
        ['SET', K.dossier(dossier.id), JSON.stringify(dossier), 'EX', DOSSIER_TTL_SECONDS],
        ['ZADD', K.dossierIndex, dossier.createdAt, dossier.id],
        ['SET', K.openDossier(dossier.ipHash, dossier.trapId ?? null), dossier.id, 'EX', OPEN_WINDOW_SECONDS],
      ]);
      const fp = dossier.meta?.fingerprintHash;
      if (typeof fp === 'string' && fp) {
        await cmd(['SET', K.fingerprint(fp), dossier.id, 'EX', FP_TTL_SECONDS]);
      }
    },

    async getDossier(id) {
      return parseDossier(await cmd(['GET', K.dossier(id)]));
    },

    async listDossiers(limit) {
      const ids = await cmd(['ZREVRANGE', K.dossierIndex, 0, Math.max(0, limit - 1)]);
      if (!Array.isArray(ids) || !ids.length) return [];
      const values = await cmd(['MGET', ...ids.map((id) => K.dossier(String(id)))]);
      return (Array.isArray(values) ? values : [])
        .map(parseDossier)
        .filter((d): d is Dossier => Boolean(d));
    },

    async deleteDossier(id) {
      await pipeline([
        ['DEL', K.dossier(id)],
        ['ZREM', K.dossierIndex, id],
      ]);
    },

    async clearDossiers(onlySimulated) {
      if (!onlySimulated) {
        const ids = (await cmd(['ZRANGE', K.dossierIndex, 0, -1])) as string[] | null;
        const list = Array.isArray(ids) ? ids.map(String) : [];
        const commands: KvCommand[] = list.map((id) => ['DEL', K.dossier(id)]);
        commands.push(['DEL', K.dossierIndex]);
        await pipeline(commands);
        return list.length;
      }
      const all = await this.listDossiers(500);
      const sim = all.filter((d) => d.meta?.simulated === true);
      const commands: KvCommand[] = [];
      for (const d of sim) {
        commands.push(['DEL', K.dossier(d.id)]);
        commands.push(['ZREM', K.dossierIndex, d.id]);
      }
      await pipeline(commands);
      return sim.length;
    },

    async findOpenDossier(ipHash, trapId, _windowMs) {
      const id = await cmd(['GET', K.openDossier(ipHash, trapId)]);
      if (!id) return null;
      return this.getDossier(String(id));
    },

    async findDossierByFingerprint(fingerprintHash, excludeId) {
      const id = await cmd(['GET', K.fingerprint(fingerprintHash)]);
      if (!id || String(id) === excludeId) return null;
      const dossier = await this.getDossier(String(id));
      if (!dossier || dossier.meta?.fingerprintHash !== fingerprintHash) return null;
      return dossier;
    },

    async bumpIpHash(ipHash) {
      const n = await cmd(['HINCRBY', K.ipCounts, ipHash, 1]);
      return Number(n ?? 1);
    },

    async addTrap(trap) {
      await this.saveTrap(trap);
    },

    async saveTrap(trap) {
      await pipeline([
        ['HSET', K.traps, trap.id, JSON.stringify(trap)],
        ['HSET', K.trapSlugs, trap.slug, trap.id],
      ]);
    },

    async getTrap(id) {
      const raw = await cmd(['HGET', K.traps, id]);
      if (typeof raw !== 'string') return null;
      try {
        return JSON.parse(raw) as Trap;
      } catch {
        return null;
      }
    },

    async getTrapBySlug(slug) {
      const id = await cmd(['HGET', K.trapSlugs, slug]);
      if (!id) return null;
      return this.getTrap(String(id));
    },

    async listTraps() {
      const raw = await cmd(['HVALS', K.traps]);
      return (Array.isArray(raw) ? raw : [])
        .map((r) => {
          try {
            return JSON.parse(String(r)) as Trap;
          } catch {
            return null;
          }
        })
        .filter(Boolean)
        .sort((a, b) => (b as Trap).createdAt - (a as Trap).createdAt) as Trap[];
    },

    async deleteTrap(id) {
      const trap = await this.getTrap(id);
      if (!trap) return;
      await pipeline([
        ['HDEL', K.traps, id],
        ['HDEL', K.trapSlugs, trap.slug],
      ]);
    },

    async getAlertConfig() {
      const raw = await cmd(['GET', K.alertConfig]);
      if (typeof raw !== 'string') return { enabled: true, minRisk: 55 };
      try {
        return { enabled: true, minRisk: 55, ...(JSON.parse(raw) as Partial<AlertConfig>) };
      } catch {
        return { enabled: true, minRisk: 55 };
      }
    },

    async setAlertConfig(config) {
      await cmd(['SET', K.alertConfig, JSON.stringify(config)]);
    },

    async addAlert(alert) {
      await pipeline([
        ['LPUSH', K.alerts, JSON.stringify(alert)],
        ['LTRIM', K.alerts, 0, 199],
      ]);
    },

    async listAlerts(limit) {
      const raw = await cmd(['LRANGE', K.alerts, 0, Math.max(0, limit - 1)]);
      return (Array.isArray(raw) ? raw : [])
        .map((r) => {
          try {
            return JSON.parse(String(r)) as AlertRecord;
          } catch {
            return null;
          }
        })
        .filter(Boolean) as AlertRecord[];
    },

    async addAudit(record) {
      await pipeline([
        ['LPUSH', K.audit, JSON.stringify(record)],
        ['LTRIM', K.audit, 0, 499],
      ]);
    },

    async listAudit(limit, cap = 500) {
      const raw = await cmd(['LRANGE', K.audit, 0, Math.max(0, Math.min(limit, cap) - 1)]);
      return (Array.isArray(raw) ? raw : [])
        .map((r) => {
          try {
            return JSON.parse(String(r)) as AuditRecord;
          } catch {
            return null;
          }
        })
        .filter(Boolean) as AuditRecord[];
    },

    async getMeta(key) {
      const raw = await cmd(['GET', K.meta(key)]);
      return typeof raw === 'string' ? raw : raw === null || raw === undefined ? null : String(raw);
    },

    async setMeta(key, value) {
      await cmd(['SET', K.meta(key), value]);
    },
  };
}
