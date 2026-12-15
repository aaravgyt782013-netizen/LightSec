import type { AlertConfig, AlertRecord, AuditRecord, Dossier, Trap, TrapEvent } from '../types';

export type StoreKind = 'kv' | 'sqlite' | 'memory';

export interface Store {
  kind: StoreKind;

  // Events
  addEvent(event: TrapEvent): Promise<void>;
  listEvents(limit: number): Promise<TrapEvent[]>;
  listEventsForDossier(dossierId: string, limit?: number): Promise<TrapEvent[]>;
  countEvents(): Promise<number>;

  // Dossiers
  addDossier(dossier: Dossier): Promise<void>;
  saveDossier(dossier: Dossier): Promise<void>;
  getDossier(id: string): Promise<Dossier | null>;
  listDossiers(limit: number): Promise<Dossier[]>;
  deleteDossier(id: string): Promise<void>;
  /** Deletes dossiers (all, or only simulated ones) and returns how many were removed. */
  clearDossiers(onlySimulated: boolean): Promise<number>;
  /** Most recent dossier for this ipHash + trap that is still "open" (updated within windowMs). */
  findOpenDossier(ipHash: string, trapId: string | null, windowMs: number): Promise<Dossier | null>;
  findDossierByFingerprint(fingerprintHash: string, excludeId?: string): Promise<Dossier | null>;
  /** Increments the lifetime counter for an ipHash and returns the new value (1 = first sighting). */
  bumpIpHash(ipHash: string): Promise<number>;

  // Traps
  addTrap(trap: Trap): Promise<void>;
  saveTrap(trap: Trap): Promise<void>;
  getTrap(id: string): Promise<Trap | null>;
  getTrapBySlug(slug: string): Promise<Trap | null>;
  listTraps(): Promise<Trap[]>;
  deleteTrap(id: string): Promise<void>;

  // Alerts + settings
  getAlertConfig(): Promise<AlertConfig>;
  setAlertConfig(config: AlertConfig): Promise<void>;
  addAlert(alert: AlertRecord): Promise<void>;
  listAlerts(limit: number): Promise<AlertRecord[]>;

  // Audit log + small key/value meta (session revocation floor, counters)
  addAudit(record: AuditRecord): Promise<void>;
  listAudit(limit: number, cap?: number): Promise<AuditRecord[]>;
  getMeta(key: string): Promise<string | null>;
  setMeta(key: string, value: string): Promise<void>;
}
