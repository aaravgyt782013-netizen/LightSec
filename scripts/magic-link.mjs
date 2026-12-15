#!/usr/bin/env node
/**
 * Mints a one-time sign-in link from the deployment's own environment variables.
 *
 *   LIGHTSEC_DASHBOARD_PASSWORD=… npm run magic-link -- --base https://lightsec.vercel.app
 *   LIGHTSEC_DASHBOARD_PASSWORD_HASH='scrypt$…' npm run magic-link -- --base https://lightsec.vercel.app --kind setup
 *
 * Options:
 *   --base <url>       public origin (required), e.g. https://lightsec.vercel.app
 *   --kind magic|setup magic = one-click sign-in · setup = plain password form page
 *   --minutes <n>      validity in minutes (default 120, max 1440)
 *
 * The token is an HMAC over the expiry minute keyed by the same derived key the
 * server uses (LIGHTSEC_SETUP_KEY → session secret → built-in default). It does
 * NOT contain the password and cannot be forged without the server env.
 */
import { createHmac } from 'node:crypto';

function arg(name, fallback = null) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  return process.argv[i + 1] ?? fallback;
}

function normalize(v) {
  if (!v) return '';
  let s = String(v).trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) s = s.slice(1, -1).trim();
  return s;
}

const env = process.env;
const plain = normalize(env.LIGHTSEC_DASHBOARD_PASSWORD);
const hash = normalize(env.LIGHTSEC_DASHBOARD_PASSWORD_HASH);
const sha = normalize(env.LIGHTSEC_DASHBOARD_PASSWORD_SHA256);

const authSecret = plain || hash || sha
  ? createHmac('sha256', normalize(env.LIGHTSEC_SESSION_SECRET) || 'lightsec-session-v2')
      .update(`${plain}|${hash}|${sha}`)
      .digest('hex')
  : null;

const linkKey = normalize(env.LIGHTSEC_SETUP_KEY) || authSecret || 'lightsec-setup-link-v1';

const base = (arg('base') || '').replace(/\/$/, '');
if (!base) {
  console.error('Usage: npm run magic-link -- --base https://your-app.vercel.app [--kind magic|setup] [--minutes 120]');
  process.exit(1);
}
const kind = arg('kind', 'magic');
const minutes = Math.min(1440, Math.max(1, Number(arg('minutes', '120')) || 120));
const exp = Date.now() + minutes * 60_000;
const bucket = Math.floor(exp / 60_000);
const context = kind === 'setup' ? 'lightsec-setup-link' : 'lightsec-magic-link';
const token = createHmac('sha256', linkKey).update(`${context}:${bucket}`).digest('base64url').slice(0, 32);
const path = kind === 'setup' ? '/api/auth/setup' : '/api/auth/magic';

console.log(`${base}${path}?exp=${exp}&t=${encodeURIComponent(token)}`);
console.log(`\n# kind=${kind} · valid for ${minutes} min · expires ${new Date(exp).toISOString()}`);
console.log(`# key source: ${normalize(env.LIGHTSEC_SETUP_KEY) ? 'LIGHTSEC_SETUP_KEY' : authSecret ? 'session secret (password/hash)' : 'built-in default (no lock configured)'}`);
