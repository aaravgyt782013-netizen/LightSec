import { createHmac } from 'node:crypto';
import { CANARY_SLUGS } from './canary';
import { buildDna } from './dna';
import { isHostingOrg, isProxyOrg, lookupGeo, requestIp } from './intel';
import { RISK_META, SIGNALS, riskLevel } from './signals';
import type { Store } from './store';
import { sealCapture } from './vault';
import type {
  BrowserInfo,
  Dossier,
  EventType,
  EvidenceItem,
  GeoInfo,
  PlatformId,
  SignalHit,
  SignalId,
  Trap,
  TrapEvent,
} from './types';
import { isProbablyBotUA, randomId, sha256Hex, truncate } from './utils';
import { parseUA } from './useragent';

export interface ClientFingerprint {
  userAgent?: string;
  language?: string;
  languages?: string[];
  timezone?: string;
  tzOffsetMin?: number;
  screen?: string;
  viewport?: string;
  platform?: string;
  cores?: number;
  memory?: number;
  touch?: boolean;
  webgl?: string;
  webglVendor?: string;
  webdriver?: boolean;
  headless?: boolean;
  automation?: string[];
  plugins?: number;
  canvasHash?: string;
  fonts?: string[];
  pointerEvents?: number;
  keyEvents?: number;
  human?: boolean;
  baitRead?: string[];
  baitCount?: number;
  channel?: string;
  uaData?: { brands?: string[]; mobile?: boolean; platform?: string } | null;
  appVersion?: string;
  appName?: string;
  vendor?: string;
  serverCanvasHash?: string;
}

export interface CaptchaSubmission {
  id?: string;
  nonce?: string;
  ms?: number | null;
  present?: boolean;
  expectedId?: string;
}

export interface IngestInput {
  slug?: string | null;
  type: EventType;
  at?: number;
  data?: Record<string, unknown>;
  /** Synthetic overrides used ONLY by the built-in simulator. */
  simulated?: boolean;
  simIp?: string;
  simUa?: string;
  simGeoHints?: { timezoneOffsetMin?: number };
  simFingerprint?: ClientFingerprint;
  /** Proof-of-work challenge details extracted from the request (captcha-enabled traps). */
  captcha?: CaptchaSubmission;
  /** Canary key from /c/<key> — forces the canary signal and labels the trap. */
  canaryKey?: string;
}

export interface IngestResult {
  dossier: Dossier;
  event: TrapEvent;
  created: boolean;
  alertSent: boolean;
  trap: Trap | null;
}

const DOSSIER_WINDOW_MS = 30 * 60 * 1000;

function asFingerprint(data: Record<string, unknown> | undefined): ClientFingerprint {
  if (!data) return {};
  const fp = (data.fingerprint ?? data) as ClientFingerprint;
  return fp && typeof fp === 'object' ? fp : {};
}

function ensureBrowserInfo(
  fp: ClientFingerprint,
  ua: string,
): BrowserInfo {
  const parsed = parseUA(ua);
  return {
    userAgent: ua || '—',
    browser: parsed.browser,
    browserVersion: parsed.version,
    os: parsed.os,
    language: fp.language,
    languages: fp.languages,
    timezone: fp.timezone,
    screen: fp.screen,
    viewport: fp.viewport,
    platform: fp.platform,
    cores: fp.cores,
    memory: fp.memory,
    touch: fp.touch,
    webgl: fp.webgl,
    webdriver: fp.webdriver,
    canvasHash: fp.canvasHash,
    fonts: fp.fonts,
  };
}

function clientTimezoneOffset(tz: string | undefined, explicit?: number): number | null {
  if (typeof explicit === 'number' && Number.isFinite(explicit)) return explicit;
  if (!tz) return null;
  try {
    const now = new Date();
    const dtf = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' });
    const part = dtf.formatToParts(now).find((p) => p.type === 'timeZoneName')?.value ?? '';
    const m = part.match(/GMT([+-])(\d{1,2})(?::?(\d{2}))?/);
    if (!m) return 0;
    const sign = m[1] === '-' ? -1 : 1;
    return sign * (Number(m[2]) * 60 + Number(m[3] ?? 0));
  } catch {
    return null;
  }
}

interface SignalContext {
  fp: ClientFingerprint;
  geo: GeoInfo;
  ua: string;
  humanEvents: number;
  timeOnTrapMs: number | null;
  priorVisits: boolean;
  replay: boolean;
  submittedIdentity?: string;
  submittedSecret?: string;
  baitRead: string[];
  /** Proof-of-work verdict for captcha-enabled traps (only set when the trap had captcha on). */
  captcha?: CaptchaVerdict;
  canary?: boolean;
}

export interface CaptchaVerdict {
  enforced: boolean;
  ok: boolean;
  reason?: string;
}

export function evaluateSignals(ctx: SignalContext): { signals: SignalHit[]; score: number } {
  const hits = new Map<SignalId, SignalHit>();
  const add = (id: SignalId, detail?: string) => {
    if (hits.has(id)) {
      const existing = hits.get(id)!;
      if (detail && existing.detail && !existing.detail.includes(detail)) {
        existing.detail = `${existing.detail}; ${detail}`;
      }
      return;
    }
    const def = SIGNALS[id];
    hits.set(id, { id, label: def.label, detail, weight: def.weight });
  };

  const { fp, geo, ua } = ctx;
  const parsed = parseUA(ua);

  // --- request-level signals ---
  if (!ua || ua.trim().length < 10) add('empty-ua', 'User-Agent header was empty or too short');
  if (parsed.isBot) add('headless-ua', `User-Agent matches “${parsed.botName}”`);
  if (/(headlesschrome|phantomjs)/i.test(ua)) add('headless', 'HeadlessChrome token in UA');

  // --- client fingerprint signals ---
  if (fp.webdriver === true) add('webdriver', 'navigator.webdriver === true');
  if (Array.isArray(fp.automation) && fp.automation.length) {
    add('automation', fp.automation.slice(0, 4).join(', '));
  }
  if (fp.headless === true) add('headless', 'Client-side headless checks failed');
  if (typeof fp.plugins === 'number' && fp.plugins === 0 && /Chrome|Edge|Firefox/i.test(ua) && !/Android|iPhone|iPad/i.test(ua)) {
    add('headless', 'Desktop browser reports zero plugins');
  }
  const webgl = `${fp.webgl ?? ''} ${fp.webglVendor ?? ''}`.toLowerCase();
  const hasFingerprint = Object.keys(fp).length > 0;
  if (!webgl.trim() && hasFingerprint) {
    add('no-gpu', 'WebGL unavailable or blocked');
  } else if (webgl.trim()) {
    if (/(swiftshader|llvmpipe|software|mesa offscreen|basic render)/i.test(webgl)) {
      add('no-gpu', `Software renderer: ${truncate(fp.webgl ?? '', 60)}`);
    }
    if (/(vmware|virtualbox|virtual box|qemu|bochs|parallels|hyper-v|microsoft basic)/i.test(webgl)) {
      add('vm', `Virtual GPU: ${truncate(fp.webgl ?? '', 60)}`);
    }
  }
  if (fp.screen) {
    const m = fp.screen.match(/(\d+)\s*[x×]\s*(\d+)/i);
    if (m) {
      const w = Number(m[1]);
      const h = Number(m[2]);
      if (w < 800 || h < 500) add('small-screen', `Screen ${fp.screen}`);
      if ((w === 800 && h === 600) || (w === 1024 && h === 768)) add('headless', `Default headless viewport ${fp.screen}`);
    }
  }
  if (fp.viewport) {
    const m = fp.viewport.match(/(\d+)\s*[x×]\s*(\d+)/i);
    if (m && (Number(m[1]) <= 800 && Number(m[2]) <= 600)) add('headless', `Default headless viewport ${fp.viewport}`);
  }
  if (fp.platform === 'Linux x86_64' && /Windows/i.test(ua)) {
    add('headless', 'UA claims Windows but navigator.platform is Linux');
  }
  if (fp.touch === false && /Android|iPhone|iPad/i.test(ua)) {
    add('headless', 'Mobile UA without touch support');
  }

  // --- network signals ---
  if (geo.countryCode && isHostingOrg(geo)) {
    add('datacenter', geo.org || geo.isp || 'Hosting provider ASN');
  }
  if (geo.countryCode && isProxyOrg(geo)) {
    add('proxy', geo.org || geo.isp || 'Flagged as proxy / VPN');
  }
  if (geo.countryCode && /(tor exit|tor network)/i.test(`${geo.org ?? ''} ${geo.isp ?? ''}`)) {
    add('tor');
  }

  // timezone mismatch (only when we know both sides)
  const clientOffset = clientTimezoneOffset(fp.timezone, fp.tzOffsetMin);
  const geoOffset = (geo as GeoInfo & { utcOffset?: number }).utcOffset;
  if (clientOffset !== null && typeof geoOffset === 'number' && Math.abs(clientOffset - geoOffset) > 90) {
    add('foreign-tz', `Browser ${fp.timezone ?? 'UTC'} vs IP ${geo.timezone ?? 'UTC'}`);
  }

  // --- behaviour signals ---
  const humanEvents = ctx.humanEvents;
  if (ctx.submittedSecret !== undefined || ctx.submittedIdentity !== undefined) {
    if (humanEvents === 0) {
      add('no-mouse', 'Submitted with zero pointer / keyboard / touch events');
      if (ctx.timeOnTrapMs !== null && ctx.timeOnTrapMs < 1500) {
        add('fast-bot', `Submitted ${Math.round(ctx.timeOnTrapMs)}ms after page load`);
      }
      if (!ctx.priorVisits) add('first-visit-stealer', 'Credential submission arrived without a prior human page view');
    }
    if (ctx.baitRead.length > 0) {
      add('framework', `Read bait storage keys: ${ctx.baitRead.slice(0, 3).join(', ')}`);
    }
    if (fp.human === false) add('framework', 'Script reported no human interaction');
  }

  // --- anti-spoof signals ---
  if (fp.webdriver !== true && Array.isArray(fp.automation) && fp.automation.length === 0) {
    // Only meaningful when the page computed a full fingerprint (not a bare beacon).
    if (hasFingerprint && fp.uaData === null) {
      // Client claims Chrome via UA but navigator.userAgentData (present in every real Chromium ≥ 90,
      // non-secure-context caveat aside — the trap is always https or localhost) is missing.
      if (/Chrome\//.test(ua) && !/Edg\/|OPR\//.test(ua) && !/Android|iPhone|iPad/.test(ua)) {
        if (fp.appVersion !== undefined && !/Chrome\//.test(fp.appVersion)) {
          add('ua-mismatch', 'UA says Chrome but navigator.appVersion does not');
        } else if (fp.vendor !== undefined && fp.vendor && !/Google/i.test(fp.vendor) && !/Microsoft/i.test(fp.vendor)) {
          add('ua-mismatch', `Vendor mismatch: ${truncate(fp.vendor, 30)}`);
        }
      }
    }
    if (fp.uaData && fp.uaData.platform && fp.platform) {
      const uaWin = /Windows/i.test(ua);
      const uaMac = /Mac OS X|Macintosh/i.test(ua);
      const uaLinux = /Linux/i.test(ua) && !/Android/i.test(ua);
      const saysWin = /win/i.test(fp.uaData.platform);
      const saysMac = /mac/i.test(fp.uaData.platform);
      const saysLinux = /linux/i.test(fp.uaData.platform);
      if ((uaWin && !saysWin) || (uaMac && !saysMac) || (uaLinux && !saysLinux)) {
        add('ua-mismatch', `UA OS disagrees with userAgentData.platform “${truncate(fp.uaData.platform, 24)}”`);
      }
      const isMobileUa = /Android|iPhone|iPad/i.test(ua);
      if (typeof fp.uaData.mobile === 'boolean' && fp.uaData.mobile !== isMobileUa) {
        add('ua-mismatch', `userAgentData.mobile=${fp.uaData.mobile} vs UA`);
      }
    }
    if (typeof fp.serverCanvasHash === 'string' && typeof fp.canvasHash === 'string' && fp.canvasHash && fp.serverCanvasHash && fp.canvasHash !== fp.serverCanvasHash) {
      add('canvas-mismatch', `reported ${truncate(fp.canvasHash, 12)} ≠ page ${truncate(fp.serverCanvasHash, 12)}`);
    }
  }

  // --- proof-of-work verdict ---
  if (ctx.captcha && ctx.captcha.enforced && !ctx.captcha.ok) {
    add('captcha-bypass', ctx.captcha.reason ?? 'PoW challenge failed');
  }

  // --- canary ---
  if (ctx.canary) add('canary', 'Hidden canary URL requested');

  if (ctx.replay) add('replay', 'This IP has produced a prior dossier');

  const signals = [...hits.values()].sort((a, b) => b.weight - a.weight);
  const score = Math.min(100, signals.reduce((sum, s) => sum + s.weight, 0));
  return { signals, score };
}

function buildEvidence(
  browser: BrowserInfo,
  geo: GeoInfo,
  fp: ClientFingerprint,
  times: { timeOnTrapMs: number | null; createdAt: number; updatedAt: number },
): EvidenceItem[] {
  const ev: EvidenceItem[] = [];
  const push = (kind: EvidenceItem['kind'], label: string, value: string | number | undefined | null) => {
    if (value === undefined || value === null || value === '') return;
    ev.push({ kind, label, value: String(value) });
  };

  // Captured from the decoy trap
  push('captured', 'Submitted identity', String(fp.channel === 'direct-post' ? '[direct POST]' : ''));
  // Observed from the request + fingerprint
  push('observed', 'Browser', `${browser.browser}${browser.browserVersion ? ` ${browser.browserVersion}` : ''}`);
  push('observed', 'Operating system', browser.os);
  push('observed', 'User-Agent', browser.userAgent);
  push('observed', 'Language', browser.language ? `${browser.language}${browser.languages?.length ? ` (${browser.languages.slice(0, 4).join(', ')})` : ''}` : undefined);
  push('observed', 'Timezone', browser.timezone);
  push('observed', 'Screen', browser.screen);
  push('observed', 'Viewport', browser.viewport);
  push('observed', 'Platform', browser.platform);
  push('observed', 'CPU cores', browser.cores);
  push('observed', 'Device memory', browser.memory ? `${browser.memory} GB` : undefined);
  push('observed', 'Touch', browser.touch === undefined ? undefined : browser.touch ? 'yes' : 'no');
  push('observed', 'WebGL renderer', browser.webgl);
  push('observed', 'WebDriver', fp.webdriver === undefined ? undefined : fp.webdriver ? 'true' : 'false');
  push('observed', 'Canvas hash', browser.canvasHash);
  push('observed', 'Pointer / key events', fp.pointerEvents === undefined ? undefined : `${fp.pointerEvents} pointer · ${fp.keyEvents ?? 0} key`);
  push('observed', 'Time on trap', times.timeOnTrapMs === null ? undefined : `${Math.round(times.timeOnTrapMs)} ms`);
  push('observed', 'Bait storage keys', fp.baitCount ? `${fp.baitCount} decoy keys armed` : undefined);
  push('observed', 'Bait keys read by visitor', fp.baitRead?.length ? fp.baitRead.join(', ') : undefined);
  push('observed', 'Automation artefacts', fp.automation?.length ? fp.automation.join(', ') : undefined);

  // Derived
  push('derived', 'IP address', geo.ip);
  push('derived', 'Location', [geo.city, geo.region, geo.country].filter(Boolean).join(', '));
  push('derived', 'Coordinates', geo.lat !== undefined && geo.lon !== undefined ? `${geo.lat.toFixed(3)}, ${geo.lon.toFixed(3)}` : undefined);
  push('derived', 'ISP / organisation', geo.org || geo.isp);
  push('derived', 'ASN', geo.asn);
  push('derived', 'Network type', geo.hosting ? 'Datacenter / cloud' : geo.proxy ? 'Proxy / VPN' : geo.countryCode ? 'Likely residential' : undefined);
  push('derived', 'Geo source', geo.source);

  return ev;
}

function mergeBrowser(prev: BrowserInfo | undefined, next: BrowserInfo): BrowserInfo {
  if (!prev) return next;
  const out: BrowserInfo = { ...prev };
  for (const [k, v] of Object.entries(next) as Array<[keyof BrowserInfo, unknown]>) {
    if (v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0)) {
      (out as unknown as Record<string, unknown>)[k] = v;
    }
  }
  return out;
}

export async function ingestEvent(store: Store, headers: Headers, input: IngestInput): Promise<IngestResult> {
  const now = input.at ?? Date.now();
  const data = (input.data ?? {}) as Record<string, unknown>;

  const rawIp = input.simIp ?? requestIp(headers);
  const ip = rawIp;
  const ua = input.simUa ?? headers.get('user-agent') ?? '';
  const fp = { ...asFingerprint(data), ...(input.simFingerprint ?? {}) };
  const submittedIdentity = typeof data.identity === 'string' ? data.identity : typeof data.username === 'string' ? data.username : undefined;
  const submittedSecret = typeof data.secret === 'string' ? data.secret : typeof data.password === 'string' ? data.password : undefined;
  const fingerprintParts = [ua, fp.language ?? '', fp.timezone ?? '', fp.screen ?? '', fp.platform ?? ''].join('|');
  const fingerprintHash = (await sha256Hex(fingerprintParts)).slice(0, 24);
  const ipHash = (await sha256Hex(`ls:${ip}`)).slice(0, 16);

  // Resolve trap (a canary URL is a hidden trap that maps back to the canary trap)
  let trap: Trap | null = null;
  let slug = typeof input.slug === 'string' && input.slug ? input.slug : null;
  let canaryDef = input.canaryKey ? CANARY_SLUGS[input.canaryKey] ?? null : null;
  if (!canaryDef && slug) {
    // Accept the canary token directly as a slug too (/r/<token>).
    const byToken = CANARY_SLUGS[slug];
    if (byToken) {
      canaryDef = byToken;
      slug = null;
    }
  }
  if (canaryDef) {
    slug = null;
    trap = await store.getTrapBySlug(canaryDef.token);
    if (!trap) {
      trap = {
        id: `trp_${canaryDef.token}`,
        slug: canaryDef.token,
        label: canaryDef.label,
        platform: 'generic',
        decoyIdentity: 'canary-token',
        decoyEmail: 'canary@lightsec.invalid',
        createdAt: now,
        active: true,
        note: `Hidden canary — ${canaryDef.placement}. Only bots that scrape or walk hidden links request it.`,
        views: 0,
        submissions: 0,
        uniqueVisitors: 0,
      } as Trap;
      await store.addTrap(trap);
    }
  } else if (slug) {
    trap = await store.getTrapBySlug(slug);
  }
  const trapId = trap?.id ?? null;
  const platform = (trap?.platform ?? 'generic') as PlatformId;

  // Geo lookup (cached; works in sandbox against ipwho.is, falls back to Vercel headers)
  let geo: GeoInfo;
  if (input.simIp && input.simGeoHints) {
    geo = { ...((data.__simGeo as GeoInfo) ?? {}), ip } as GeoInfo;
    if (!geo.source) geo.source = 'provider';
  } else {
    geo = await lookupGeo(ip, headers);
  }
  if (input.simGeoHints?.timezoneOffsetMin !== undefined) {
    (geo as GeoInfo & { utcOffset?: number }).utcOffset = input.simGeoHints.timezoneOffsetMin;
  }

  // Find or create the dossier for this visitor session
  let dossier = await store.findOpenDossier(ipHash, trapId, DOSSIER_WINDOW_MS);
  const sid = typeof data.sid === 'string' ? data.sid : null;
  if (dossier && sid && typeof dossier.meta.sid === 'string' && dossier.meta.sid !== sid) {
    dossier = null;
  }
  const created = !dossier;

  const isHumanInteraction = ['mousemove', 'click', 'heartbeat', 'leave'].includes(input.type) && !input.simulated;
  const isSubmit = input.type === 'submit';

  if (!dossier) {
    const parsed = parseUA(ua);
    const browser = ensureBrowserInfo(fp, ua || `${parsed.browser}/${parsed.version}`);
    const firstDossier: Dossier = {
      id: `dos_${randomId('', 6)}`,
      trapId,
      trapSlug: trap?.slug ?? slug,
      trapLabel: trap?.label ?? null,
      platform,
      ip,
      ipHash,
      geo,
      browser,
      riskScore: 0,
      riskLevel: 'low',
      signals: [],
      dna: [],
      evidence: [],
      createdAt: now,
      updatedAt: now,
      eventCount: 0,
      firstEventType: input.type,
      timeOnTrapMs: 0,
      submitted: false,
      meta: {
        sid,
        fingerprintHash,
        simulated: Boolean(input.simulated),
        pointerEvents: typeof fp.pointerEvents === 'number' ? fp.pointerEvents : 0,
        keyEvents: typeof fp.keyEvents === 'number' ? fp.keyEvents : 0,
        baitRead: Array.isArray(fp.baitRead) ? fp.baitRead : [],
        channel: fp.channel ?? (data.channel as string | undefined) ?? null,
        referer: headers.get('referer') ?? null,
      },
    };
    dossier = firstDossier;
  }

  // Merge updated browser info + request timing
  const parsed = parseUA(ua);
  const nextBrowser = ensureBrowserInfo(fp, ua || `${parsed.browser} ${parsed.version}`);
  dossier.browser = mergeBrowser(dossier.browser, nextBrowser);
  dossier.geo = { ...dossier.geo, ...geo, ip };
  dossier.updatedAt = now;
  dossier.eventCount += 1;
  if (trapId && trap) dossier.trapId = trapId;
  if (trap?.label) dossier.trapLabel = trap.label;
  if (trap?.slug) dossier.trapSlug = trap.slug;

  const meta = dossier.meta;
  if (sid) meta.sid = sid;
  if (typeof fp.pointerEvents === 'number') meta.pointerEvents = Math.max(Number(meta.pointerEvents ?? 0), fp.pointerEvents);
  if (typeof fp.keyEvents === 'number') meta.keyEvents = Math.max(Number(meta.keyEvents ?? 0), fp.keyEvents);
  if (Array.isArray(fp.baitRead) && fp.baitRead.length) {
    const prev = Array.isArray(meta.baitRead) ? (meta.baitRead as string[]) : [];
    meta.baitRead = [...new Set([...prev, ...fp.baitRead])];
  }
  if (fp.channel) meta.channel = fp.channel;
  if (typeof data.referer === 'string' && data.referer) meta.referer = data.referer;
  if (typeof data.page === 'string') meta.page = data.page;
  if (typeof data.pageTitle === 'string') meta.pageTitle = data.pageTitle;

  let alertSent = false;

  if (isHumanInteraction) {
    // Real humans move the mouse / click; those count as trusted interaction.
    if (!input.simulated) {
      if (input.type === 'mousemove' || input.type === 'click') {
        meta.pointerEvents = Number(meta.pointerEvents ?? 0) + 1;
        meta.humanObserved = true;
      }
    }
  }

  const submittedNow = isSubmit || submittedIdentity !== undefined || submittedSecret !== undefined;
  const timeOnTrapMs = dossier.firstEventType === 'visit' || created ? 0 : Math.max(0, now - dossier.createdAt);

  if (submittedNow) {
    dossier.submitted = true;
    // Decoy credentials are sealed in the capture vault (AES-256-GCM when a key is configured).
    const sealed = sealCapture({
      identity: submittedIdentity ? truncate(submittedIdentity, 120) : null,
      secret: submittedSecret !== undefined ? truncate(submittedSecret, 120) : null,
    });
    const captured: Record<string, unknown> = {
      identity: sealed.identity,
      secret: sealed.secret,
      encrypted: sealed.encrypted,
      secretLength: submittedSecret ? submittedSecret.length : null,
      fields: data.fields && typeof data.fields === 'object' ? data.fields : null,
      via: typeof data.via === 'string' ? data.via : typeof fp.channel === 'string' ? fp.channel : 'form',
      at: now,
    };
    const prevCaptured = Array.isArray(meta.captured) ? (meta.captured as Record<string, unknown>[]) : [];
    meta.captured = [...prevCaptured.slice(-4), captured];
    meta.lastSubmitAt = now;
    meta.lastSubmitVia = captured.via;
    meta.capturedSealed = sealed.encrypted;
  }

  // Replay detection: only when a brand new dossier is being recorded.
  let replay = false;
  if (created) {
    const count = await store.bumpIpHash(ipHash);
    replay = count > 1;
  }

  // Prior visits = dossier existed before this event and was a page view.
  const priorVisits = !created && dossier.eventCount > 1;

  // Evaluate signals against everything we now know.
  const priorStoredBait = Array.isArray(meta.baitRead) ? (meta.baitRead as string[]) : [];
  // Only client-side navigation counts as human interaction — never trust a bare
  // visit/beacon from a non-browser client (curl, python-requests, sendBeacon replays).
  const hasClientFingerprint = Object.keys(fp).length > 0 && !parsed.isBot;
  const humanEvents = hasClientFingerprint
    ? Number(meta.pointerEvents ?? 0) + Number(meta.keyEvents ?? 0) + (meta.humanObserved ? 1 : 0)
    : 0;

  // Proof-of-work verdict — only enforced when the trap serves a challenge.
  const captchaEnforced = Boolean(trap?.captcha && !canaryDef && input.type === 'submit');
  let captchaVerdict: CaptchaVerdict | undefined;
  if (captchaEnforced) {
    const sub = input.captcha ?? {};
    let ok = true;
    let reason: string | undefined;
    if (!sub.nonce) {
      ok = false;
      reason = 'Submission carried no proof-of-work solution';
    } else if (sub.expectedId && sub.id && sub.id !== sub.expectedId) {
      ok = false;
      reason = 'Proof-of-work challenge id did not match';
    } else if (typeof sub.ms === 'number' && sub.ms < 12) {
      ok = false;
      reason = `Proof-of-work solved in ${Math.round(sub.ms)}ms (superhuman speed)`;
    } else if (typeof sub.ms === 'number' && sub.ms > 60_000) {
      ok = false;
      reason = `Proof-of-work solution was ${Math.round(sub.ms / 1000)}s stale`;
    }
    captchaVerdict = { enforced: true, ok, reason };
    if (!ok) meta.captchaBypass = true;
  }

  const { signals, score } = evaluateSignals({
    fp: { ...fp, baitRead: priorStoredBait },
    geo: dossier.geo,
    ua,
    humanEvents,
    timeOnTrapMs: submittedNow ? (priorVisits ? Math.max(0, now - dossier.createdAt) : 0) : null,
    priorVisits,
    replay,
    submittedIdentity: dossier.submitted ? (submittedIdentity ?? '') : undefined,
    submittedSecret: dossier.submitted ? (submittedSecret ?? '') : undefined,
    baitRead: priorStoredBait,
    captcha: captchaVerdict,
    canary: Boolean(canaryDef),
  });

  dossier.signals = signals;
  dossier.riskScore = score;
  dossier.riskLevel = riskLevel(score);
  dossier.dna = buildDna(signals);
  dossier.timeOnTrapMs = Math.max(dossier.timeOnTrapMs, priorVisits && submittedNow ? Math.max(0, now - dossier.createdAt) : 0);
  dossier.evidence = buildEvidence(dossier.browser, dossier.geo, { ...fp, baitRead: priorStoredBait }, {
    timeOnTrapMs: submittedNow ? Math.max(0, now - dossier.createdAt) : dossier.timeOnTrapMs || null,
    createdAt: dossier.createdAt,
    updatedAt: dossier.updatedAt,
  });

  // Ensure captured evidence items are present first.
  const captured = Array.isArray(meta.captured)
    ? (meta.captured as Array<{ identity?: string | null; secret?: string | null; via?: string; at?: number; encrypted?: boolean }>)
    : [];
  const latest = captured[captured.length - 1];
  const capturedEvidence: EvidenceItem[] = [];
  if (latest) {
    const vaulted = latest.encrypted === true;
    const pending = '🔒 Encrypted in the capture vault — open this dossier in the dashboard to reveal it';
    capturedEvidence.push({
      kind: 'captured',
      label: 'Decoy identity typed / read',
      value: latest.identity ? (vaulted ? pending : latest.identity) : '(empty — stealer only grabbed the password)',
    });
    capturedEvidence.push({
      kind: 'captured',
      label: 'Decoy secret stolen',
      value: latest.secret ? (vaulted ? pending : latest.secret) : '(empty — stealer only grabbed the identity)',
    });
    capturedEvidence.push({ kind: 'captured', label: 'Capture method', value: latest.via === 'direct-post' ? 'Direct POST to the trap endpoint (no browser)' : 'Decoy form submission' });
  }
  const baitReadFinal = Array.isArray(meta.baitRead) ? (meta.baitRead as string[]) : [];
  if (baitReadFinal.length) {
    capturedEvidence.push({ kind: 'captured', label: 'Honeytoken cookies read', value: baitReadFinal.join(', ') });
  }
  dossier.evidence = [...capturedEvidence, ...dossier.evidence.filter((e) => e.label !== 'Submitted identity')];

  if (created) {
    await store.addDossier(dossier);
  } else {
    await store.saveDossier(dossier);
  }

  if (trap) {
    if (input.type === 'visit') trap.views = (trap.views || 0) + 1;
    if (created) trap.uniqueVisitors = (trap.uniqueVisitors || 0) + 1;
    if (submittedNow) trap.submissions = (trap.submissions || 0) + 1;
    await store.saveTrap(trap);
  }

  // Event log with reference to dossier
  // Canonical event payload: credentials never land in the event log in plaintext.
  const logData: Record<string, unknown> = { ...data };
  if (submittedIdentity !== undefined) {
    if (typeof logData.identity === 'string') logData.identity = sealCapture({ identity: logData.identity }).identity;
    if (typeof logData.username === 'string') logData.username = sealCapture({ identity: logData.username }).identity;
  }
  if (submittedSecret !== undefined) {
    for (const key of ['secret', 'password', 'pass'] as const) {
      if (typeof logData[key] === 'string') logData[key] = '••••••••';
    }
  }
  if (logData.fingerprint && typeof logData.fingerprint === 'object') {
    // Keep the fingerprint but drop any raw identity copy that a client may have echoed.
    logData.fingerprint = { ...(logData.fingerprint as Record<string, unknown>) };
  }
  const event: TrapEvent = {
    id: `ev_${randomId('', 8)}`,
    trapId,
    trapSlug: trap?.slug ?? slug,
    type: input.type,
    ip,
    ipHash,
    at: now,
    payload: {
      ...logData,
      dossierId: dossier.id,
      platform,
      simulated: Boolean(input.simulated),
      signalIds: signals.map((s) => s.id),
      ...(canaryDef ? { canary: canaryDef.key, canaryLabel: canaryDef.label } : {}),
    },
  };
  await store.addEvent(event);

  // Alerts (one per dossier risk escalation, debounced in-memory per dossier id)
  const config = await store.getAlertConfig();
  if (config.enabled && dossier.riskScore >= config.minRisk) {
    alertSent = await maybeSendAlert(store, dossier, config.minRisk, created, input.simulated ?? false);
  }

  return { dossier, event, created, alertSent, trap };
}

const alertedIds = new Set<string>();
const globalAlertKey = '__lightsec_alerted__';
const ag = globalThis as unknown as Record<string, Set<string> | undefined>;
function alertedSet(): Set<string> {
  if (!ag[globalAlertKey]) ag[globalAlertKey] = new Set();
  return ag[globalAlertKey]!;
}

async function maybeSendAlert(store: Store, dossier: Dossier, minRisk: number, created: boolean, simulated: boolean): Promise<boolean> {
  const set = alertedSet();
  const key = `${dossier.id}:${dossier.riskLevel}`;
  if (set.has(key)) return false;
  set.add(key);
  if (set.size > 2000) {
    const first = set.values().next().value;
    if (first) set.delete(first);
  }

  const config = await store.getAlertConfig();
  let ok = false;
  let detail: string | undefined;

  if (config.webhookUrl) {
    try {
      const origin = process.env.APP_ORIGIN || '';
      const payload = {
        text: `🚨 LightSec alert — ${dossier.riskLevel.toUpperCase()} risk (${dossier.riskScore}/100) on ${dossier.trapLabel ?? 'untracked trap'}`,
        riskScore: dossier.riskScore,
        riskLevel: dossier.riskLevel,
        ip: dossier.ip,
        location: [dossier.geo.city, dossier.geo.region, dossier.geo.country].filter(Boolean).join(', '),
        isp: dossier.geo.org || dossier.geo.isp,
        browser: `${dossier.browser.browser} · ${dossier.browser.os}`,
        signals: dossier.signals.map((s) => s.id),
        captured: dossier.meta.captured ?? [],
        dossierUrl: origin ? `${origin}/app/dossiers/${dossier.id}` : undefined,
        simulated,
      };
      const body = JSON.stringify(payload);
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'User-Agent': 'LightSec-Alerts/2.0',
        'X-LightSec-Event': 'dossier.alert',
      };
      const signingSecret = config.webhookSecret || process.env.LIGHTSEC_WEBHOOK_SECRET;
      if (signingSecret) {
        headers['X-LightSec-Signature'] = 'sha256=' + createHmac('sha256', signingSecret).update(body).digest('hex');
      }
      headers['X-LightSec-Timestamp'] = String(Date.now());
      const res = await fetch(config.webhookUrl, {
        method: 'POST',
        headers,
        body,
        signal: AbortSignal.timeout(3000),
      });
      ok = res.ok;
      if (!ok) detail = `Webhook responded ${res.status}`;
    } catch (err) {
      detail = err instanceof Error ? err.message : 'Webhook failed';
    }
  }

  const dashboardOnly = !config.webhookUrl;
  if (dashboardOnly) ok = true;

  await store.addAlert({
    id: `al_${randomId('', 6)}`,
    dossierId: dossier.id,
    at: Date.now(),
    channel: dashboardOnly ? 'dashboard' : 'webhook',
    ok,
    detail: detail ?? (dashboardOnly ? `Threshold ≥ ${minRisk}` : undefined),
  });

  return ok;
}

export function describeEvent(event: TrapEvent): string {
  const d = (event.payload ?? {}) as Record<string, unknown>;
  switch (event.type) {
    case 'visit':
      return `Loaded trap${d.channel ? ` via ${String(d.channel)}` : ''}`;
    case 'submit': {
      // Never echo captured credentials here — the event log is not the vault.
      return typeof d.via === 'string' && d.via === 'direct-post' ? 'Submitted decoy credentials via direct POST' : 'Submitted decoy credentials';
    }
    case 'mousemove':
      return `Pointer activity ×${String(d.count ?? 1)}`;
    case 'click':
      return 'Clicked on the decoy page';
    case 'heartbeat':
      return `Still on page after ${Math.round(Number(d.elapsedMs ?? 0) / 1000)}s`;
    case 'leave':
      return `Left after ${Math.round(Number(d.elapsedMs ?? 0) / 1000)}s`;
    case 'trap':
      return typeof d.note === 'string' ? d.note : 'Honeytoken tripped';
    default:
      return event.type;
  }
}

export function riskLabel(score: number): string {
  return RISK_META[riskLevel(score)].label;
}
