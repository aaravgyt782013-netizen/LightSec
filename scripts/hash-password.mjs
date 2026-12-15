#!/usr/bin/env node
/**
 * Generates values for the dashboard-lock environment variables.
 *
 *   npm run hash-password -- "your long password"
 *   npm run hash-password            (prompts on stdin, no echo)
 *   echo "your password" | npm run hash-password
 *
 * Output:
 *   LIGHTSEC_DASHBOARD_PASSWORD_HASH    scrypt hash (recommended — never store the plaintext)
 *   LIGHTSEC_DASHBOARD_PASSWORD_SHA256  sha256 hex (last-resort fallback)
 *   LIGHTSEC_TOTP_SECRET                fresh base32 secret for 2FA
 *   LIGHTSEC_CAPTURE_KEY                fresh random key for the encrypted capture vault
 */
import { createHash, randomBytes, scryptSync } from 'node:crypto';
import { readFileSync } from 'node:fs';

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32(buf) {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

function hashScrypt(password) {
  const salt = randomBytes(16);
  const N = 16384;
  const r = 8;
  const p = 1;
  const hash = scryptSync(password, salt, 32, { N, r, p });
  return `scrypt$${N}$${r}$${p}$${salt.toString('base64url')}$${hash.toString('base64url')}`;
}

async function readPassword() {
  const arg = process.argv.slice(2).join(' ').trim();
  if (arg) return arg;
  if (!process.stdin.isTTY) {
    const raw = readFileSync(0, 'utf8');
    return raw.replace(/\r?\n$/, '');
  }
  process.stdout.write('Password: ');
  return await new Promise((resolve) => {
    const stdin = process.stdin;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let buf = '';
    stdin.on('data', (ch) => {
      if (ch === '\r' || ch === '\n' || ch === '\u0004') {
        stdin.setRawMode(false);
        process.stdout.write('\n');
        stdin.pause();
        resolve(buf);
      } else if (ch === '\u0003') {
        process.exit(1);
      } else if (ch === '\u007f') {
        buf = buf.slice(0, -1);
      } else {
        buf += ch;
      }
    });
  });
}

const password = await readPassword();
const hash = password ? hashScrypt(password) : '<no password given>';
const sha = password ? createHash('sha256').update(password, 'utf8').digest('hex') : '<no password given>';
const totp = base32(randomBytes(20));
const capture = randomBytes(32).toString('base64url');

console.log(`\nAdd these to your host (e.g. Vercel → Project → Settings → Environment Variables), then redeploy:\n`);
console.log(`LIGHTSEC_DASHBOARD_PASSWORD_HASH=${hash}`);
console.log(`LIGHTSEC_DASHBOARD_PASSWORD_SHA256=${sha}`);
console.log(`LIGHTSEC_TOTP_SECRET=${totp}`);
console.log(`LIGHTSEC_CAPTURE_KEY=${capture}`);
console.log(`\nNotes:`);
console.log(`  • PASSWORD_HASH is the recommended one — it cannot be reversed into the password.`);
console.log(`  • Setting TOTP_SECRET turns on two-factor sign-in (6-digit authenticator code).`);
console.log(`  • CAPTURE_KEY encrypts captured decoy secrets at rest (AES-256-GCM). Rotating it`);
console.log(`    makes older captures unreadable rather than exposing them.`);
console.log(`  • Remove LIGHTSEC_DASHBOARD_PASSWORD if you switch to the hash.\n`);
