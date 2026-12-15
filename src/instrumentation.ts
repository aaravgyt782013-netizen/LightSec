/**
 * Runs once when a Next.js server instance boots (nodejs runtime).
 * Seeds two demo traps with deterministic slugs so the product is usable
 * right after `npm run dev` or a fresh deploy, and so trap links stay valid
 * across serverless instances.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  try {
    const { getStore } = await import('./lib/store');
    const { ensureSeedTraps } = await import('./lib/traps');
    const store = await getStore();
    await ensureSeedTraps(store);
  } catch (err) {
    console.warn('[lightsec] seed skipped:', err instanceof Error ? err.message : err);
  }
}
