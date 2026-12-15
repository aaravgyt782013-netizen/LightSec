import { createKvStore, kvEnv } from './kv';
import { createMemoryStore } from './memory';
import { createSqliteStore } from './sqlite';
import type { Store } from './types';

export type { Store } from './types';

const globalKey = '__lightsec_store__';
const g = globalThis as unknown as Record<string, Promise<Store> | undefined>;

async function initStore(): Promise<Store> {
  const env = kvEnv();
  if (env) {
    try {
      return createKvStore(env);
    } catch {
      // fall through to other backends
    }
  }

  // Serverless hosts without a durable KV configured: memory keeps demo working.
  if (process.env.VERCEL || process.env.LIGHTSEC_STORE === 'memory') {
    return createMemoryStore();
  }

  try {
    return createSqliteStore();
  } catch {
    return createMemoryStore();
  }
}

export function getStore(): Promise<Store> {
  if (!g[globalKey]) g[globalKey] = initStore();
  return g[globalKey]!;
}
