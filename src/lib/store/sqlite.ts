import type { AlertConfig, AlertRecord, AuditRecord, Dossier, Trap, TrapEvent } from '../types';
import type { Store } from './types';

/**
 * SQLite-backed store using Node's built-in `node:sqlite` (no native build step).
 * Used for local development / self-hosting. On serverless hosts use the KV store.
 */

interface SqliteDb {
  exec(sql: string): void;
  prepare(sql: string): {
    run(...params: unknown[]): unknown;
    get(...params: unknown[]): Record<string, unknown> | undefined;
    all(...params: unknown[]): Record<string, unknown>[];
  };
}

const globalKey = '__lightsec_sqlite_store__';
const g = globalThis as unknown as Record<string, { db: SqliteDb; ipCounts: Map<string, number> } | undefined>;

async function openDb(): Promise<SqliteDb> {
  const { DatabaseSync } = (await import('node:sqlite')) as unknown as {
    DatabaseSync: new (path: string) => SqliteDb;
  };
  const fs = await import('node:fs');
  const path = await import('node:path');
  const os = await import('node:os');

  const candidates = [
    process.env.LIGHTSEC_DB_PATH,
    process.cwd() + '/data/lightsec.db',
    path.join(os.tmpdir(), 'lightsec.db'),
  ].filter(Boolean) as string[];

  let lastError: unknown = null;
  for (const candidate of candidates) {
    try {
      fs.mkdirSync(path.dirname(candidate), { recursive: true });
      const db = new DatabaseSync(candidate);
      initSchema(db);
      return db;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError ?? new Error('Unable to open SQLite database');
}

function initSchema(db: SqliteDb) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      trap_id TEXT,
      trap_slug TEXT,
      type TEXT NOT NULL,
      ip TEXT NOT NULL,
      ip_hash TEXT NOT NULL,
      at INTEGER NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_events_at ON events(at DESC);
    CREATE INDEX IF NOT EXISTS idx_events_ip_hash ON events(ip_hash);

    CREATE TABLE IF NOT EXISTS dossiers (
      id TEXT PRIMARY KEY,
      trap_id TEXT,
      ip_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_dossiers_updated ON dossiers(updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_dossiers_ip_hash ON dossiers(ip_hash);

    CREATE TABLE IF NOT EXISTS traps (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      created_at INTEGER NOT NULL,
      payload TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS alerts (
      id TEXT PRIMARY KEY,
      dossier_id TEXT NOT NULL,
      at INTEGER NOT NULL,
      payload TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit (
      id TEXT PRIMARY KEY,
      at INTEGER NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_audit_at ON audit(at DESC);
  `);
}

async function db(): Promise<SqliteDb> {
  if (!g[globalKey]) {
    g[globalKey] = { db: await openDb(), ipCounts: new Map() };
  }
  return g[globalKey]!.db;
}

function parseRow<T>(row: Record<string, unknown> | undefined): T | null {
  if (!row) return null;
  return JSON.parse(String(row.payload)) as T;
}

export function createSqliteStore(): Store {
  return {
    kind: 'sqlite',

    async addEvent(event) {
      const conn = await db();
      conn
        .prepare('INSERT OR REPLACE INTO events (id, trap_id, trap_slug, type, ip, ip_hash, at, payload) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(event.id, event.trapId ?? null, event.trapSlug ?? null, event.type, event.ip, event.ipHash, event.at, JSON.stringify(event));
    },

    async listEvents(limit) {
      const conn = await db();
      const rows = conn.prepare('SELECT payload FROM events ORDER BY at DESC LIMIT ?').all(limit);
      return rows.map((r) => JSON.parse(String(r.payload)) as TrapEvent);
    },

    async listEventsForDossier(dossierId, limit = 500) {
      const conn = await db();
      const rows = conn
        .prepare("SELECT payload FROM events WHERE payload LIKE ? ORDER BY at ASC LIMIT ?")
        .all(`%"dossierId":"${dossierId}"%`, limit);
      return rows.map((r) => JSON.parse(String(r.payload)) as TrapEvent);
    },

    async countEvents() {
      const conn = await db();
      const row = conn.prepare('SELECT COUNT(*) AS c FROM events').get();
      return Number(row?.c ?? 0);
    },

    async addDossier(dossier) {
      await this.saveDossier(dossier);
    },

    async saveDossier(dossier) {
      const conn = await db();
      conn
        .prepare(
          `INSERT INTO dossiers (id, trap_id, ip_hash, created_at, updated_at, payload) VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET updated_at = excluded.updated_at, payload = excluded.payload`,
        )
        .run(dossier.id, dossier.trapId ?? null, dossier.ipHash, dossier.createdAt, dossier.updatedAt, JSON.stringify(dossier));
    },

    async getDossier(id) {
      const conn = await db();
      const row = conn.prepare('SELECT payload FROM dossiers WHERE id = ?').get(id);
      return parseRow<Dossier>(row);
    },

    async listDossiers(limit) {
      const conn = await db();
      const rows = conn.prepare('SELECT payload FROM dossiers ORDER BY created_at DESC LIMIT ?').all(limit);
      return rows.map((r) => JSON.parse(String(r.payload)) as Dossier);
    },

    async deleteDossier(id) {
      const conn = await db();
      conn.prepare('DELETE FROM dossiers WHERE id = ?').run(id);
    },

    async clearDossiers(onlySimulated) {
      const conn = await db();
      if (!onlySimulated) {
        const row = conn.prepare('SELECT COUNT(*) AS c FROM dossiers').get();
        conn.prepare('DELETE FROM dossiers').run();
        return Number(row?.c ?? 0);
      }
      const rows = conn.prepare('SELECT id, payload FROM dossiers').all();
      let removed = 0;
      for (const row of rows) {
        const d = JSON.parse(String(row.payload)) as Dossier;
        if (d.meta?.simulated === true) {
          conn.prepare('DELETE FROM dossiers WHERE id = ?').run(String(row.id));
          removed += 1;
        }
      }
      return removed;
    },

    async findOpenDossier(ipHash, trapId, windowMs) {
      const conn = await db();
      const cutoff = Date.now() - windowMs;
      const row = conn
        .prepare('SELECT payload FROM dossiers WHERE ip_hash = ? AND trap_id IS ? AND updated_at >= ? ORDER BY updated_at DESC LIMIT 1')
        .get(ipHash, trapId ?? null, cutoff);
      return parseRow<Dossier>(row);
    },

    async findDossierByFingerprint(fingerprintHash, excludeId) {
      const conn = await db();
      const rows = conn.prepare('SELECT payload FROM dossiers ORDER BY created_at DESC LIMIT 500').all();
      for (const row of rows) {
        const d = JSON.parse(String(row.payload)) as Dossier;
        if (d.meta?.fingerprintHash === fingerprintHash && d.id !== excludeId) return d;
      }
      return null;
    },

    async bumpIpHash(ipHash) {
      const conn = await db();
      const key = `ip:${ipHash}`;
      const row = conn.prepare('SELECT value FROM meta WHERE key = ?').get(key);
      const next = Number(row?.value ?? 0) + 1;
      conn.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(next));
      return next;
    },

    async addTrap(trap) {
      await this.saveTrap(trap);
    },

    async saveTrap(trap) {
      const conn = await db();
      conn
        .prepare('INSERT INTO traps (id, slug, created_at, payload) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload')
        .run(trap.id, trap.slug, trap.createdAt, JSON.stringify(trap));
    },

    async getTrap(id) {
      const conn = await db();
      return parseRow<Trap>(conn.prepare('SELECT payload FROM traps WHERE id = ?').get(id));
    },

    async getTrapBySlug(slug) {
      const conn = await db();
      return parseRow<Trap>(conn.prepare('SELECT payload FROM traps WHERE slug = ?').get(slug));
    },

    async listTraps() {
      const conn = await db();
      const rows = conn.prepare('SELECT payload FROM traps ORDER BY created_at DESC').all();
      return rows.map((r) => JSON.parse(String(r.payload)) as Trap);
    },

    async deleteTrap(id) {
      const conn = await db();
      conn.prepare('DELETE FROM traps WHERE id = ?').run(id);
    },

    async getAlertConfig() {
      const conn = await db();
      const row = conn.prepare("SELECT value FROM meta WHERE key = 'alert_config'").get();
      if (!row) return { enabled: true, minRisk: 55 };
      try {
        return { enabled: true, minRisk: 55, ...(JSON.parse(String(row.value)) as Partial<AlertConfig>) };
      } catch {
        return { enabled: true, minRisk: 55 };
      }
    },

    async setAlertConfig(config) {
      const conn = await db();
      conn
        .prepare("INSERT INTO meta (key, value) VALUES ('alert_config', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
        .run(JSON.stringify(config));
    },

    async addAlert(alert) {
      const conn = await db();
      conn.prepare('INSERT OR REPLACE INTO alerts (id, dossier_id, at, payload) VALUES (?, ?, ?, ?)').run(alert.id, alert.dossierId, alert.at, JSON.stringify(alert));
    },

    async listAlerts(limit) {
      const conn = await db();
      const rows = conn.prepare('SELECT payload FROM alerts ORDER BY at DESC LIMIT ?').all(limit);
      return rows.map((r) => JSON.parse(String(r.payload)) as AlertRecord);
    },

    async addAudit(record) {
      const conn = await db();
      conn.prepare('INSERT OR REPLACE INTO audit (id, at, payload) VALUES (?, ?, ?)').run(record.id, record.at, JSON.stringify(record));
    },

    async listAudit(limit, cap = 500) {
      const conn = await db();
      const rows = conn.prepare('SELECT payload FROM audit ORDER BY at DESC LIMIT ?').all(Math.min(limit, cap));
      return rows.map((r) => JSON.parse(String(r.payload)) as AuditRecord);
    },

    async getMeta(key) {
      const conn = await db();
      const row = conn.prepare('SELECT value FROM meta WHERE key = ?').get(key);
      return row ? String(row.value) : null;
    },

    async setMeta(key, value) {
      const conn = await db();
      conn.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
    },
  };
}
