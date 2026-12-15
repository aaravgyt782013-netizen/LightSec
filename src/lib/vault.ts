import { decryptText, encryptText, isEncrypted } from './crypto';
import { captureKey } from './security';
import type { Dossier, EvidenceItem } from './types';

/**
 * Capture vault.
 *
 * Captured decoy secrets (and the identity the visitor typed) are encrypted
 * at rest with AES-256-GCM using LIGHTSEC_CAPTURE_KEY — or the dashboard
 * password when no dedicated key is set. The ciphertext lives in
 * `meta.captured[]`; the ciphertext also replaces the credentials in the raw
 * event payload so the event log never holds plaintext.
 *
 * Server-rendered pages behind the dashboard lock decrypt just-in-time for
 * the owner. Everything else (JSON APIs, list views, dashboards) receives the
 * masked dossier. When no key is configured (local dev with the lock off),
 * captures stay plaintext and `vaultActive()` is false.
 */

export interface VaultCapture {
  identity?: string | null;
  secret?: string | null;
  secretLength?: number | null;
  via?: string;
  at?: number;
  encrypted?: boolean;
  fields?: unknown;
  [key: string]: unknown;
}

export function captureList(dossier: Dossier): VaultCapture[] {
  const meta = (dossier?.meta ?? {}) as Record<string, unknown>;
  return Array.isArray(meta.captured) ? (meta.captured as VaultCapture[]) : [];
}

export function vaultActive(): boolean {
  return captureKey() !== null;
}

/** True when a capture is stored encrypted. */
export function isVaultCapture(cap: VaultCapture | undefined | null): boolean {
  if (!cap) return false;
  return cap.encrypted === true || isEncrypted(cap.secret) || isEncrypted(cap.identity);
}

/**
 * Prepares a capture for storage. With a vault key configured, identity and
 * secret are encrypted; without one they are stored as-is (local dev only).
 */
export function sealCapture(capture: { identity?: string | null; secret?: string | null }): {
  identity: string | null;
  secret: string | null;
  encrypted: boolean;
} {
  const key = captureKey();
  const identity = capture.identity ? String(capture.identity) : null;
  const secret = capture.secret !== undefined && capture.secret !== null ? String(capture.secret) : null;
  if (!key) return { identity, secret, encrypted: false };
  return {
    identity: identity !== null ? encryptText(identity, key) ?? identity : null,
    secret: secret !== null ? encryptText(secret, key) ?? secret : null,
    encrypted: true,
  };
}

/** Value that is safe to place in an event payload / log (never the plaintext). */
export function sealedForLog(value: string | undefined | null): string | null {
  if (value === undefined || value === null || value === '') return null;
  const sealed = sealCapture({ identity: String(value) });
  return sealed.identity;
}

export interface RevealedCapture extends VaultCapture {
  /** True when a stored ciphertext could not be decrypted (key changed / missing). */
  locked?: boolean;
}

/** Decrypts every capture on a dossier (server-side only) for the owner's detail page. */
export function revealCaptures(dossier: Dossier): RevealedCapture[] {
  const key = captureKey();
  return captureList(dossier).map((cap) => {
    if (!isVaultCapture(cap)) return { ...cap, locked: false };
    const out: RevealedCapture = { ...cap, locked: false };
    if (typeof cap.identity === 'string' && isEncrypted(cap.identity)) {
      const plain = key ? decryptText(cap.identity, key) : null;
      if (plain === null) {
        out.identity = null;
        out.locked = true;
      } else {
        out.identity = plain;
      }
    }
    if (typeof cap.secret === 'string' && isEncrypted(cap.secret)) {
      const plain = key ? decryptText(cap.secret, key) : null;
      if (plain === null) {
        out.secret = null;
        out.locked = true;
      } else {
        out.secret = plain;
      }
    }
    return out;
  });
}

/** Dossier with the captured credentials revealed + evidence refreshed (server-rendered owner page). */
export function revealDossier(dossier: Dossier): Dossier {
  const revealed = revealCaptures(dossier);
  const latest = revealed[revealed.length - 1];
  const evidence: EvidenceItem[] = (dossier.evidence ?? []).map((e) => {
    if (!latest) return e;
    if (e.label === 'Decoy identity typed / read') {
      return { ...e, value: latest.locked ? '🔒 encrypted capture — key changed since it was stored' : latest.identity || e.value };
    }
    if (e.label === 'Decoy secret stolen') {
      return { ...e, value: latest.locked ? '🔒 encrypted capture — key changed since it was stored' : latest.secret || e.value };
    }
    return e;
  });
  return { ...dossier, evidence, meta: { ...dossier.meta, captured: revealed } };
}

function maskValue(value: string): string {
  if (value.length <= 2) return '••';
  if (value.length <= 6) return `${value[0]}•••${value[value.length - 1]}`;
  return `${value.slice(0, 2)}••••••${value.slice(-2)}`;
}

/** Dossier safe to serialise to JSON / list views: secrets are masked, never plaintext or ciphertext. */
export function maskDossier(dossier: Dossier): Dossier {
  const list = captureList(dossier);
  if (!list.length) return dossier;
  const masked = list.map((cap) => ({
    ...cap,
    identity: cap.identity ? maskValue(String(cap.identity)) : cap.identity ?? null,
    secret: cap.secret ? '••••••••' : cap.secret ?? null,
    encrypted: isVaultCapture(cap),
    masked: true,
  }));
  const evidence = (dossier.evidence ?? []).map((e) => {
    if (e.label === 'Decoy secret stolen') return { ...e, value: '•••••••• (revealed on the dossier page)' };
    if (e.label === 'Decoy identity typed / read' && e.value && !e.value.startsWith('(') && !e.value.startsWith('•')) {
      return { ...e, value: maskValue(e.value) };
    }
    return e;
  });
  return { ...dossier, evidence, meta: { ...dossier.meta, captured: masked, vaultMasked: true } };
}

export interface VaultStats {
  active: boolean;
  encryptedCount: number;
  plaintextCount: number;
}

export function vaultStats(dossiers: Dossier[]): VaultStats {
  let encryptedCount = 0;
  let plaintextCount = 0;
  for (const d of dossiers) {
    const list = captureList(d);
    if (!list.length) continue;
    if (isVaultCapture(list[list.length - 1])) encryptedCount += 1;
    else plaintextCount += 1;
  }
  return { active: vaultActive(), encryptedCount, plaintextCount };
}
