import type { Store } from './store';
import type { AuditRecord } from './types';
import { randomId } from './utils';

/**
 * Audit log — every dashboard-side security event (sign-in attempts, lockouts,
 * trap changes, settings changes, data deletions, canary triggers) is appended
 * here so the owner can review what happened to their own control plane.
 */

export type AuditAction =
  | 'login.success'
  | 'login.failed'
  | 'login.locked'
  | 'auth.totp_failed'
  | 'logout'
  | 'sessions.revoked'
  | 'auth.setup_magic_link'
  | 'auth.setup_totp'
  | 'trap.create'
  | 'trap.update'
  | 'trap.delete'
  | 'settings.update'
  | 'dossiers.clear'
  | 'dossier.delete'
  | 'canary.tripped'
  | 'canary.triggered'
  | 'csrf.blocked'
  | 'ratelimit.blocked';

export interface AuditInput {
  action: AuditAction;
  ip?: string;
  actor?: string;
  detail?: string;
  meta?: Record<string, unknown>;
}

const MAX_AUDIT = 500;

export async function recordAudit(store: Store, input: AuditInput): Promise<void> {
  try {
    const rec: AuditRecord = {
      id: `aud_${randomId('', 8)}`,
      at: Date.now(),
      action: input.action,
      ip: input.ip,
      actor: input.actor ?? 'dashboard',
      detail: input.detail ? input.detail.slice(0, 400) : undefined,
      meta: input.meta,
    };
    await store.addAudit(rec);
  } catch {
    // Never let audit logging break the request it is describing.
  }
}

export async function listAudit(store: Store, limit = 100): Promise<AuditRecord[]> {
  try {
    return await store.listAudit(limit, MAX_AUDIT);
  } catch {
    return [];
  }
}
