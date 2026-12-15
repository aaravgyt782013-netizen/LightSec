import { getPlatform } from './platforms';
import type { Store } from './store';
import type { PlatformId, Trap } from './types';
import { randomId, randomSlug, truncate } from './utils';

export const MAX_TRAPS = 40;

/** Deterministic slugs so the auto-seeded traps are stable across serverless instances. */
export const SEED_TRAPS: Array<{ slug: string; label: string; platform: PlatformId; decoyIdentity: string; decoyEmail?: string; note: string }> = [
  {
    slug: 'instagram-decoy',
    label: 'Instagram decoy',
    platform: 'instagram',
    decoyIdentity: 'aarav.official_',
    note: 'Seed trap — share this link wherever your real profile is public.',
  },
  {
    slug: 'gmail-decoy',
    label: 'Gmail decoy',
    platform: 'gmail',
    decoyIdentity: 'aarav.kumar@mail.com',
    decoyEmail: 'aarav.kumar@mail.com',
    note: 'Seed trap — for places that ask for your email address.',
  },
];

export async function ensureSeedTraps(store: Store): Promise<void> {
  const existing = await store.listTraps();
  if (existing.length > 0) return;
  const platformDef = getPlatform('instagram');
  for (const seed of SEED_TRAPS) {
    const trap: Trap = {
      id: `trp_seed_${seed.slug.replace(/[^a-z0-9]/g, '_')}`,
      slug: seed.slug,
      label: seed.label,
      platform: seed.platform,
      decoyIdentity: seed.decoyIdentity,
      decoyEmail: seed.decoyEmail ?? platformDef.lookup?.decoy ?? 'aarav.kumar@mail.com',
      createdAt: Date.now(),
      active: true,
      note: seed.note,
      views: 0,
      submissions: 0,
      uniqueVisitors: 0,
    };
    await store.addTrap(trap);
  }
}

export interface CreateTrapInput {
  label?: string;
  platform?: string;
  decoyIdentity?: string;
  decoyEmail?: string;
  note?: string;
  captcha?: boolean;
}

function normalizePlatform(raw: string | undefined): PlatformId {
  const p = getPlatform(raw);
  return p.id;
}

export async function createTrap(store: Store, input: CreateTrapInput): Promise<{ trap?: Trap; error?: string }> {
  const existing = await store.listTraps();
  if (existing.length >= MAX_TRAPS) {
    return { error: `Trap limit reached (${MAX_TRAPS}). Delete an old trap first.` };
  }

  const platform = getPlatform(normalizePlatform(input.platform));
  const label = truncate((input.label || `${platform.name} decoy`).trim(), 60) || `${platform.name} decoy`;
  const decoyIdentity = truncate((input.decoyIdentity || platform.lookup?.decoy || 'aarav.kumar').trim(), 64);
  const decoyEmail = truncate((input.decoyEmail || 'aarav.kumar@mail.com').trim(), 80);

  // Ensure slug uniqueness (extremely unlikely to collide, but be safe).
  let slug = randomSlug(platform.id.slice(0, 2));
  for (let i = 0; i < 4; i++) {
    const clash = await store.getTrapBySlug(slug);
    if (!clash) break;
    slug = randomSlug(platform.id.slice(0, 2));
  }

  const trap: Trap = {
    id: `trp_${randomId('', 8)}`,
    slug,
    label,
    platform: platform.id,
    decoyIdentity,
    decoyEmail,
    createdAt: Date.now(),
    active: true,
    note: input.note ? truncate(input.note, 160) : undefined,
    views: 0,
    submissions: 0,
    uniqueVisitors: 0,
    captcha: Boolean(input.captcha),
  };

  await store.addTrap(trap);
  return { trap };
}

export function trapHoneypotPath(trap: Pick<Trap, 'slug'>): string {
  return `/r/${trap.slug}`;
}
