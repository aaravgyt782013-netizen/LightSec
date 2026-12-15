# LightSec

**Turn account stealers into dossiers.**

LightSec is a honeytoken trap network for your accounts. You plant realistic decoy sign-in pages for the services you use (Instagram, Gmail, Discord, GitHub, and more). Anyone — or any bot — who tries to log in on a decoy page is fingerprinted and filed into a **dossier**: IP, network, geolocation, browser, automation framework, behaviour and Threat DNA. The password they walk away with is bait, never your real one.

> **The honest promise:** no tool can stop a stealer from reading a password you type on a *real* login page. What LightSec does is make sure that anyone who comes after your accounts leaves their fingerprint behind — and that the credential they steal from your trap is worthless.

## What it does

| | |
|---|---|
| **Decoy traps** | 13 prepared brands + a custom portal. Each trap gets a unique `/r/<slug>` link and a realistic decoy login page. |
| **Honeytokens** | Bait cookies and `localStorage` "session" keys are planted on load. A script reading them trips a trap event; a human never touches them. |
| **21-signal detection** | Headless/WebDriver/automation artefacts, software GPU, datacenter ASN, proxy/VPN/Tor, timezone mismatch, zero pointer events, inhuman submit timing, replay detection, spoofed-UA/canvas mismatches, skipped proof-of-work and canary hits. |
| **Dossiers** | IP, geolocation, ISP/ASN, browser, OS, screen, WebGL renderer, canvas hash, time on trap, decoy credentials captured — plus a **Threat DNA** bar that lets you recognise the same crew across accounts. |
| **Live dashboard** | Threat map, stats, DNA mix, most-triggered signals, event feed, filterable dossier archive. |
| **Stealer simulator** | Six realistic attacker scenarios (Puppeteer farm, infostealer replay, residential proxy, drive-by grab, Tor scraper, curious human) that run through the real ingest pipeline. |
| **Alerts** | Threshold + webhook (Discord/Slack/any JSON endpoint) with a test button and optional HMAC-SHA256 signing (`X-LightSec-Signature`). |
| **Dashboard lock** | Optional gate for `/app` + management APIs: password, scrypt hash, sha256, optional TOTP 2FA, one-time magic/setup links, signed expiring sessions, “sign out everywhere”. |
| **Capture vault** | Captured decoy credentials are encrypted at rest with AES-256-GCM (`LIGHTSEC_CAPTURE_KEY` or the dashboard password). APIs and lists only ever see masked values. |
| **Hardening** | CSRF/same-origin guard on every mutating API, per-IP rate limits, progressive sign-in lockout, strict CSP + HSTS, canary tokens, security audit log. |
| **Storage** | SQLite locally (`node:sqlite`, zero native deps) → Vercel KV / Upstash Redis in the cloud (auto-detected) → in-memory fallback. |

## Quick start

```bash
npm install
npm run dev
# open http://localhost:3000

# optional: lock the dashboard (prints hash, TOTP secret, capture key)
npm run hash-password -- "your long password"

# optional: mint a one-time sign-in link from the current environment
LIGHTSEC_DASHBOARD_PASSWORD="…" npm run magic-link -- --base https://your-app.vercel.app --minutes 60
```

Two demo traps (`/r/instagram-decoy` and `/r/gmail-decoy`) are seeded automatically on first boot.

## How to protect an account

1. Open **Dashboard → Traps → New trap** and pick the service you want to protect (or **Anything else → Custom portal**).
2. Copy the `/r/<slug>` link (or scan its QR code).
3. Put that link where credential thieves and scrapers look for you — your public bio, replies to "free followers" bait, anywhere that isn't your real login.
4. When a stealer tries the trap you get a dossier in the dashboard (and a webhook ping if configured). The decoy password it captured will never work on the real service.

> Only plant traps for accounts you own, and follow the laws of your jurisdiction. Never type your real password on a trap page — the secret field is a decoy.

## How detection works

The decoy page (`/r/<slug>`) is self-contained HTML — it never contacts the real social network. On load it:

- plants honeytoken cookies + storage keys and wraps `Storage.prototype.getItem/key` and `document.cookie` to log any script that reads them;
- probes for WebDriver, headless renderers, Playwright/Selenium artefacts, software/virtual GPUs, default viewport sizes and inconsistent platforms;
- records pointer/key activity, time on trap and the submission path, and ships everything with `navigator.sendBeacon` to `/api/ingest`.

`POST /api/ingest` accepts the beacon JSON, plane form posts, and direct `application/json` submissions (what a credential-stuffing script would send). The server enriches with IP, GeoIP (`ipwho.is`, cached; falls back to Vercel edge geo headers), classifies hosting/proxy ASNs, merges the browser fingerprint, scores the signals and writes the dossier + events.

Signal scoring starts at 0 and adds each triggered signal's weight, capped at 100. Risk levels: **low** (<30), **medium** (30–54), **high** (55–79), **critical** (80+). Scores are heuristics — treat a dossier as evidence to investigate, not a verdict.

## API

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/ingest` | Trap event beacon / credential submission (JSON, form, direct POST) |
| `GET` | `/api/ingest` | Health check |
| `GET` / `POST` | `/api/traps` | List traps with stats / create a trap (supports `captcha: true` for the PoW gate) |
| `PATCH` / `DELETE` | `/api/traps/:id` | Arm-pause / edit (label, decoy fields, note, `captcha`) / delete a trap |
| `GET` | `/api/dashboard` | Everything the dashboard needs as JSON (captured credentials are masked) |
| `GET` | `/api/simulate` | List simulator scenarios |
| `POST` | `/api/simulate` | Run a scenario (`{ "scenario": "puppeteer-farm" }`) |
| `DELETE` | `/api/dossiers/:id` | Delete a dossier |
| `POST` | `/api/dossiers/clear` | `{ "onlySimulated": true }` clears simulated dossiers; `{ "onlySimulated": false, "confirm": "CLEAR" }` wipes all |
| `GET` / `PUT` | `/api/alerts` | Read / update alert threshold, webhook and webhook signing secret |
| `POST` | `/api/auth/login` | Sign in (JSON or native form POST; password + optional `totp`), progressive lockout |
| `POST` | `/api/auth/logout` | Clear the session cookie |
| `GET` | `/api/auth/status` | `{ locked, authed, totp, expiresAt }` |
| `GET` | `/api/auth/magic` | One-time sign-in link (`?exp=…&t=…`), minted from `/api/security/links` |
| `GET` / `POST` | `/api/auth/setup` | Server-rendered setup form behind a one-time link (works with JS disabled) |
| `GET` | `/api/security/links` | Mint a 10-minute magic link + 30-minute setup link (authenticated) |
| `GET` | `/api/security/totp` | Current otpauth URI, or a fresh TOTP secret to configure (authenticated) |
| `POST` | `/api/security/revoke` | “Sign out everywhere” — bumps the server-side revocation floor |
| `GET` | `/c/:key`, `/api/canary` | Canary tokens — hidden URLs only bots request; any hit files a dossier |
| `GET` | `/robots.txt` | Disallows `/app/`, `/api/`, `/r/` and the robots canary `/c/robots/` |

Every mutating dashboard API (`POST`/`PUT`/`PATCH`/`DELETE`) enforces a same-origin check (`Origin` / `Sec-Fetch-Site`) plus per-IP rate limits with `Retry-After`.

## Deploying to Vercel

1. Push this repo and import it in Vercel (framework: **Next.js**, no build tweaks needed).
2. **Persistence:** serverless functions have no durable disk, so without extra config the app runs on an in-memory store that resets on cold starts. To persist traps and dossiers, add a **Vercel KV (Upstash Redis)** store to the project and connect it — `KV_REST_API_URL` / `KV_REST_API_TOKEN` are detected automatically. Generic names `LIGHTSEC_KV_URL` / `LIGHTSEC_KV_TOKEN` work too.
3. **Lock the dashboard (recommended for public deployments):** run `npm run hash-password -- "your long password"`. It prints ready-to-paste values:
   - `LIGHTSEC_DASHBOARD_PASSWORD_HASH` — scrypt hash (recommended; `LIGHTSEC_DASHBOARD_PASSWORD` and `LIGHTSEC_DASHBOARD_PASSWORD_SHA256` also work as alternatives)
   - `LIGHTSEC_TOTP_SECRET` — optional second factor (6-digit authenticator code)
   - `LIGHTSEC_CAPTURE_KEY` — key for the AES-256-GCM capture vault
   - optional `LIGHTSEC_SETUP_KEY` — fixed key for signing one-time links

   With a lock configured, `/app` and its APIs require a signed, expiring session cookie (7 days, httpOnly, SameSite=Lax, Secure). `/r/<slug>`, `/c/*`, `POST /api/ingest` and `GET /api/auth/status` stay public. **Forgot the password or mistyped the env var?** Sign in with the **Login page** (native form POST — works even without JavaScript), or open **Security center → Emergency sign-in links** while signed in to mint a one-time magic link / setup link that bypasses the password form entirely.
4. Optionally set `APP_ORIGIN=https://your-domain` so webhook payloads include absolute dossier links.
5. In production, IP geolocation uses `ipwho.is` with a short timeout and falls back to Vercel's `x-vercel-ip-*` headers.
6. If you add a KV store, the audit log, revocation floor and settings are persisted there too. Without it, serverless instances keep memory-only state (traps self-seed deterministically on every cold start).

### Security model (short version)

- **Sessions** — HMAC-signed, expiring (7 days), nonce-bearing cookies. Changing the password or `LIGHTSEC_SESSION_SECRET` invalidates every session. `POST /api/security/revoke` sets a server-side revocation floor that kills all sessions on every device within ~1.5 s.
- **Sign-in** — progressive per-IP lockout after 4 failures (30 s → 1 min → 5 min → 15 min), 10 attempts/min rate limit, 350 ms constant delay, timing-safe compares, optional TOTP. Every attempt is in the audit log.
- **Capture vault** — decoy identity/secret are AES-256-GCM encrypted before storage (`enc.v1.…`), including in the raw event payload. JSON APIs return masked values only; plaintext is decrypted just-in-time on the server-rendered dossier page behind the lock.
- **CSRF** — every mutating API checks `Origin` / `Sec-Fetch-Site` against the request host (+ `APP_ORIGIN`); cross-origin calls get 403 and an audit entry. Session cookies are `SameSite=Lax`.
- **Headers** — strict CSP on dashboard and honeypot pages (`default-src 'none'` on the trap), HSTS preload, `X-Frame-Options`, nosniff, Referrer-Policy, Permissions-Policy, `Cross-Origin-Resource-Policy`, `Cache-Control: no-store` on private responses.
- **Canaries** — hidden URLs in `robots.txt`, an invisible anchor, an HTML comment and a response header. Any hit files a dossier with the `canary` signal.
- **Proof-of-work gate** — optional per trap. The page solves a small FNV-1a hash puzzle; missing, mismatched, stale or superhuman (<12 ms) solutions fire `captcha-bypass`.
- **Webhooks** — optional signing secret → `X-LightSec-Signature: sha256=<HMAC-SHA256(body)>` + `X-LightSec-Timestamp` + `X-LightSec-Event`.

## Self-hosting

`npm run build && npm start`. The SQLite database is created at `./data/lightsec.db` (override with `LIGHTSEC_DB_PATH`).

## Project structure

```
src/
  app/
    page.tsx                 marketing landing page (live trap preview, dossier anatomy)
    r/[slug]/route.ts        honeypot page renderer (self-contained HTML)
    app/...                  dashboard: overview, traps, dossiers, dossier detail, simulator,
                             security center, settings
    api/...                  ingest, traps, dossiers, simulate, alerts, dashboard, auth/*, security/*
    c/[key]/route.ts         canary token endpoint (always answers 404)
  components/                UI (threat map, threat DNA, risk ring, QR, panels…)
  lib/
    pipeline.ts              ingest → fingerprint → signals → dossier
    signals.ts               21 signal definitions + risk levels
    auth.ts                  dashboard lock: password/hash/sha256, sessions, TOTP, one-time links
    session-server.ts        revocation floor (shared, short-TTL cache)
    security.ts              CSRF/origin guard, security headers, capture key
    crypto.ts                scrypt hashing, AES-256-GCM vault primitives, safe compares
    vault.ts                 capture sealing, masking, just-in-time reveal
    audit.ts                 security audit log writer/reader
    api-guard.ts             shared mutation guard (CSRF + rate limit + audit)
    canary.ts                canary token definitions
    setup-links.ts           magic/setup link builders
    ratelimit.ts             per-IP limits + progressive login lockout
    proxy.ts                 Next.js 16 proxy: gates /app + APIs, hardens API headers
    simulator.ts             6 attacker scenarios
    honeypot.ts              decoy page HTML/CSS/JS generator (+ PoW gate)
    intel.ts                 IP extraction, GeoIP lookup + caching, ASN classification
    store/                   kv.ts (Upstash/Vercel KV) · sqlite.ts (node:sqlite) · memory.ts
    platforms.ts             brand definitions (look, decoy field hints, bait keys)
scripts/
  hash-password.mjs         generates PASSWORD_HASH / SHA256 / TOTP / CAPTURE_KEY values
  magic-link.mjs            mints a one-time magic/setup sign-in link from the server env
```

## License

MIT. Brand glyphs come from [Simple Icons](https://simpleicons.org) (CC0-1.0) and are used only to render the decoy pages; LightSec is not affiliated with any of these services.
