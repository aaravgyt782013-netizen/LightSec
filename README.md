# LightSec

**Turn account stealers into dossiers.**

LightSec is a honeytoken trap network for your accounts. You plant realistic decoy sign-in pages for the services you use (Instagram, Gmail, Discord, GitHub, and more). Anyone — or any bot — who tries to log in on a decoy page is fingerprinted and filed into a **dossier**: IP, network, geolocation, browser, automation framework, behaviour and Threat DNA. The password they walk away with is bait, never your real one.

> **The honest promise:** no tool can stop a stealer from reading a password you type on a *real* login page. What LightSec does is make sure that anyone who comes after your accounts leaves their fingerprint behind — and that the credential they steal from your trap is worthless.

## What it does

| | |
|---|---|
| **Decoy traps** | 13 prepared brands + a custom portal. Each trap gets a unique `/r/<slug>` link and a realistic decoy login page. |
| **Honeytokens** | Bait cookies and `localStorage` "session" keys are planted on load. A script reading them trips a trap event; a human never touches them. |
| **17-signal detection** | Headless/WebDriver/automation artefacts, software GPU, datacenter ASN, proxy/VPN/Tor, timezone mismatch, zero pointer events, inhuman submit timing, replay detection and more. |
| **Dossiers** | IP, geolocation, ISP/ASN, browser, OS, screen, WebGL renderer, canvas hash, time on trap, decoy credentials captured — plus a **Threat DNA** bar that lets you recognise the same crew across accounts. |
| **Live dashboard** | Threat map, stats, DNA mix, most-triggered signals, event feed, filterable dossier archive. |
| **Stealer simulator** | Six realistic attacker scenarios (Puppeteer farm, infostealer replay, residential proxy, drive-by grab, Tor scraper, curious human) that run through the real ingest pipeline. |
| **Alerts** | Threshold + webhook (Discord/Slack/any JSON endpoint) with a test button. |
| **Dashboard lock** | Optional password gate for `/app` + management APIs via `LIGHTSEC_DASHBOARD_PASSWORD`. |
| **Storage** | SQLite locally (`node:sqlite`, zero native deps) → Vercel KV / Upstash Redis in the cloud (auto-detected) → in-memory fallback. |

## Quick start

```bash
npm install
npm run dev
# open http://localhost:3000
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
| `GET` / `POST` | `/api/traps` | List traps with stats / create a trap |
| `PATCH` / `DELETE` | `/api/traps/:id` | Arm-pause or rename / delete a trap |
| `GET` | `/api/dashboard` | Everything the dashboard needs as JSON |
| `GET` | `/api/simulate` | List simulator scenarios |
| `POST` | `/api/simulate` | Run a scenario (`{ "scenario": "puppeteer-farm" }`) |
| `DELETE` | `/api/dossiers/:id` | Delete a dossier |
| `POST` | `/api/dossiers/clear` | `{ "onlySimulated": true }` clears simulated dossiers; `{ "onlySimulated": false, "confirm": "CLEAR" }` wipes all |
| `GET` / `PUT` | `/api/alerts` | Read / update alert threshold and webhook |

## Deploying to Vercel

1. Push this repo and import it in Vercel (framework: **Next.js**, no build tweaks needed).
2. **Persistence:** serverless functions have no durable disk, so without extra config the app runs on an in-memory store that resets on cold starts. To persist traps and dossiers, add a **Vercel KV (Upstash Redis)** store to the project and connect it — `KV_REST_API_URL` / `KV_REST_API_TOKEN` are detected automatically. Generic names `LIGHTSEC_KV_URL` / `LIGHTSEC_KV_TOKEN` work too.
3. **Lock the dashboard (recommended for public deployments):** set `LIGHTSEC_DASHBOARD_PASSWORD` in the project's environment variables. `/app` and its APIs then require a session cookie (signed from that password); `/r/<slug>` trap pages and `POST /api/ingest` stay public. Without the variable the dashboard is open to anyone with the URL.
4. Optionally set `APP_ORIGIN=https://your-domain` so webhook payloads include absolute dossier links.
5. In production, IP geolocation uses `ipwho.is` with a short timeout and falls back to Vercel's `x-vercel-ip-*` headers.

## Self-hosting

`npm run build && npm start`. The SQLite database is created at `./data/lightsec.db` (override with `LIGHTSEC_DB_PATH`).

## Project structure

```
src/
  app/
    page.tsx                 marketing landing page (live trap preview, dossier anatomy)
    r/[slug]/route.ts        honeypot page renderer (self-contained HTML)
    app/...                  dashboard: overview, traps, dossiers, dossier detail, simulator, settings
    api/...                  ingest, traps, dossiers, simulate, alerts, dashboard
  components/                UI (threat map, threat DNA, risk ring, QR, panels…)
  lib/
    pipeline.ts              ingest → fingerprint → signals → dossier
    signals.ts               17 signal definitions + risk levels
    auth.ts                  optional dashboard lock (HMAC session cookie)
    proxy.ts                 Next.js 16 proxy: gates /app + APIs when the lock is on
    simulator.ts             6 attacker scenarios
    honeypot.ts              decoy page HTML/CSS/JS generator
    intel.ts                 IP extraction, GeoIP lookup + caching, ASN classification
    store/                   kv.ts (Upstash/Vercel KV) · sqlite.ts (node:sqlite) · memory.ts
    platforms.ts             brand definitions (look, decoy field hints, bait keys)
```

## License

MIT. Brand glyphs come from [Simple Icons](https://simpleicons.org) (CC0-1.0) and are used only to render the decoy pages; LightSec is not affiliated with any of these services.
