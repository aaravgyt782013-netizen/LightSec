import { ingestEvent, type ClientFingerprint, type IngestResult } from './pipeline';
import { getPlatform } from './platforms';
import type { Store } from './store';
import type { Trap } from './types';
import type { EventType, GeoInfo, PlatformId } from './types';

export interface SimScenario {
  id: string;
  name: string;
  emoji: string;
  summary: string;
  expectedRisk: 'low' | 'medium' | 'high' | 'critical';
  platform: PlatformId;
  geo: GeoInfo;
  ua: string;
  fingerprint: ClientFingerprint;
  delayMs: number;
  steps: Array<{ type: EventType; atMs: number; data?: Record<string, unknown> }>;
  submit?: { identity: string; secret: string; via?: string; directPost?: boolean };
  tzOffsetMin?: number;
}

const CHROME_WIN =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const CHROME_LINUX =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
const HEADLESS_UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36';

export const SCENARIOS: SimScenario[] = [
  {
    id: 'puppeteer-farm',
    name: 'Puppeteer farm',
    emoji: '🤖',
    summary: 'Headless Chrome on a Hetzner VPS fills the decoy form in under a second. Every automation flag fires.',
    expectedRisk: 'critical',
    platform: 'instagram',
    geo: {
      ip: '88.99.44.17',
      country: 'Germany',
      countryCode: 'DE',
      region: 'Bavaria',
      city: 'Nuremberg',
      lat: 49.4521,
      lon: 11.0767,
      isp: 'Hetzner Online GmbH',
      org: 'Hetzner Online GmbH',
      asn: 'AS24940',
      timezone: 'Europe/Berlin',
      hosting: true,
      source: 'provider',
    },
    ua: HEADLESS_UA,
    fingerprint: {
      language: 'en-US',
      timezone: 'Europe/Berlin',
      screen: '1280x720',
      viewport: '1280x600',
      platform: 'Linux x86_64',
      cores: 2,
      memory: 2,
      touch: false,
      webgl: 'Google SwiftShader',
      webdriver: true,
      headless: true,
      automation: ['navigator.webdriver', '__playwright', 'cdc_adoQpoasnfa76pfcZLmcfl_'],
      plugins: 0,
      canvasHash: 'a41f9c02',
      pointerEvents: 0,
      keyEvents: 0,
      human: false,
      baitRead: ['ig_session', 'ds_user_id'],
      baitCount: 5,
    },
    tzOffsetMin: 60,
    delayMs: 0,
    steps: [
      { type: 'visit', atMs: 0 },
      { type: 'trap', atMs: 120, data: { note: 'Honeytoken storage key read: ig_session', key: 'ig_session' } },
      { type: 'trap', atMs: 180, data: { note: 'Honeytoken storage key read: ds_user_id', key: 'ds_user_id' } },
    ],
    submit: { identity: 'aarav.official_', secret: 'sunflower-cove-27', via: 'form' },
  },
  {
    id: 'infostealer-replay',
    name: 'Infostealer replay bot',
    emoji: '💀',
    summary: 'A credential-stuffing script POSTs stolen logins straight to the trap endpoint — no browser at all.',
    expectedRisk: 'critical',
    platform: 'gmail',
    geo: {
      ip: '51.15.204.88',
      country: 'France',
      countryCode: 'FR',
      region: 'Hauts-de-France',
      city: 'Roubaix',
      lat: 50.6942,
      lon: 3.1746,
      isp: 'OVH SAS',
      org: 'OVHcloud',
      asn: 'AS16276',
      timezone: 'Europe/Paris',
      hosting: true,
      source: 'provider',
    },
    ua: 'python-requests/2.32.3',
    fingerprint: {
      channel: 'direct-post',
      language: 'en-US',
      timezone: 'Europe/Paris',
      webgl: '',
      webdriver: false,
      headless: false,
      human: false,
      plugins: 0,
      pointerEvents: 0,
      keyEvents: 0,
      baitCount: 5,
    },
    tzOffsetMin: 60,
    delayMs: 500,
    steps: [],
    submit: { identity: 'aarav.kumar@mail.com', secret: 'cedar-whisper-72', via: 'direct-post', directPost: true },
  },
  {
    id: 'residential-proxy',
    name: 'Residential proxy script',
    emoji: '🕵️',
    summary: 'Playwright through a Dutch VPN exit tries to look human. Datacenter + proxy + VM renderer give it away.',
    expectedRisk: 'high',
    platform: 'discord',
    geo: {
      ip: '185.107.56.203',
      country: 'Netherlands',
      countryCode: 'NL',
      region: 'North Holland',
      city: 'Amsterdam',
      lat: 52.3676,
      lon: 4.9041,
      isp: 'M247 Europe SRL',
      org: 'M247 VPN / Proxy',
      asn: 'AS9009',
      timezone: 'Europe/Amsterdam',
      hosting: true,
      proxy: true,
      source: 'provider',
    },
    ua: CHROME_LINUX,
    fingerprint: {
      language: 'en-GB',
      timezone: 'America/New_York',
      screen: '1920x1080',
      viewport: '1882x958',
      platform: 'Linux x86_64',
      cores: 4,
      memory: 4,
      touch: false,
      webgl: 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1650 Direct3D11 vs_5_0 ps_5_0, D3D11)',
      webdriver: false,
      headless: false,
      automation: ['__pw_manual'],
      plugins: 3,
      canvasHash: '7b20e5d1',
      pointerEvents: 3,
      keyEvents: 12,
      human: true,
      baitRead: [],
      baitCount: 4,
    },
    tzOffsetMin: -300,
    delayMs: 9000,
    steps: [
      { type: 'visit', atMs: 0 },
      { type: 'mousemove', atMs: 300, data: { count: 3 } },
    ],
    submit: { identity: 'aarav.kumar@mail.com', secret: 'pixel-harbor-38', via: 'form' },
  },
  {
    id: 'drive-by-stealer',
    name: 'Drive-by credential grab',
    emoji: '⚡',
    summary: 'A stealer script opens the trap, scrapes every storage key and submits instantly without a single human event.',
    expectedRisk: 'critical',
    platform: 'snapchat',
    geo: {
      ip: '104.28.211.75',
      country: 'United States',
      countryCode: 'US',
      region: 'California',
      city: 'San Jose',
      lat: 37.3382,
      lon: -121.8863,
      isp: 'Cloudflare WARP',
      org: 'Cloudflare, Inc.',
      asn: 'AS13335',
      timezone: 'America/Los_Angeles',
      hosting: true,
      proxy: true,
      source: 'provider',
    },
    ua: CHROME_WIN,
    fingerprint: {
      language: 'en-US',
      timezone: 'America/Los_Angeles',
      screen: '1920x1080',
      viewport: '1920x950',
      platform: 'Win32',
      cores: 8,
      memory: 8,
      touch: false,
      webgl: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
      webdriver: false,
      headless: true,
      automation: ['__selenium_unwrapped', 'domAutomation'],
      plugins: 0,
      canvasHash: 'e09c44aa',
      pointerEvents: 0,
      keyEvents: 0,
      human: false,
      baitRead: ['web_session', 'sc_at', 'sc_csrf'],
      baitCount: 4,
    },
    tzOffsetMin: -480,
    delayMs: 0,
    steps: [
      { type: 'visit', atMs: 0 },
      { type: 'trap', atMs: 60, data: { note: 'Honeytoken storage key read: web_session', key: 'web_session' } },
      { type: 'trap', atMs: 90, data: { note: 'Honeytoken storage key read: sc_at', key: 'sc_at' } },
    ],
    submit: { identity: 'aarav.snaps', secret: 'copper-mango-64', via: 'form' },
  },
  {
    id: 'tor-scraper',
    name: 'Tor exit-node scraper',
    emoji: '🧅',
    summary: 'Requests arrive from a Tor exit with no user agent. Anonymous, but not invisible.',
    expectedRisk: 'critical',
    platform: 'x',
    geo: {
      ip: '185.220.101.34',
      country: 'Germany',
      countryCode: 'DE',
      region: 'Hesse',
      city: 'Frankfurt',
      lat: 50.1109,
      lon: 8.6821,
      isp: 'Tor exit node',
      org: 'Tor network / anonymity',
      asn: 'AS205100',
      timezone: 'Europe/Berlin',
      proxy: true,
      source: 'provider',
    },
    ua: '',
    fingerprint: {
      channel: 'direct-post',
      language: 'en-US',
      timezone: 'UTC',
      webgl: '',
      webdriver: false,
      headless: true,
      human: false,
      plugins: 0,
      pointerEvents: 0,
      keyEvents: 0,
      baitCount: 5,
    },
    tzOffsetMin: 0,
    delayMs: 200,
    steps: [{ type: 'visit', atMs: 0, data: { channel: 'page-load' } }],
    submit: { identity: 'aarav_x', secret: 'signal-ember-92', via: 'direct-post', directPost: true },
  },
  {
    id: 'curious-human',
    name: 'Curious human',
    emoji: '🙂',
    summary: 'A real person on a home connection clicks around for 14 seconds and types the decoy credentials. Low risk — and still logged.',
    expectedRisk: 'low',
    platform: 'github',
    geo: {
      ip: '49.36.181.42',
      country: 'India',
      countryCode: 'IN',
      region: 'Uttar Pradesh',
      city: 'Ghaziabad',
      lat: 28.6692,
      lon: 77.4538,
      isp: 'Reliance Jio Infocomm Limited',
      org: 'Reliance Jio',
      asn: 'AS55836',
      timezone: 'Asia/Kolkata',
      hosting: false,
      proxy: false,
      source: 'provider',
    },
    ua: CHROME_WIN,
    fingerprint: {
      language: 'en-IN',
      languages: ['en-IN', 'hi-IN', 'en'],
      timezone: 'Asia/Kolkata',
      screen: '1920x1080',
      viewport: '1536x730',
      platform: 'Win32',
      cores: 8,
      memory: 8,
      touch: false,
      webgl: 'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)',
      webdriver: false,
      headless: false,
      automation: [],
      plugins: 5,
      canvasHash: '31c7b8e2',
      pointerEvents: 64,
      keyEvents: 21,
      human: true,
      baitRead: [],
      baitCount: 4,
    },
    tzOffsetMin: 330,
    delayMs: 14000,
    steps: [
      { type: 'visit', atMs: 0 },
      { type: 'mousemove', atMs: 2400, data: { count: 18 } },
      { type: 'click', atMs: 5200 },
      { type: 'mousemove', atMs: 6400, data: { count: 26 } },
      { type: 'heartbeat', atMs: 12000, data: { elapsedMs: 12000 } },
    ],
    submit: { identity: 'aaravgyt782013', secret: 'cobalt-orbit-31', via: 'form' },
  },
];

export function getScenario(id: string): SimScenario | undefined {
  return SCENARIOS.find((s) => s.id === id);
}

export async function runScenario(store: Store, scenarioId: string): Promise<{ scenario: SimScenario; results: IngestResult[] } | null> {
  const scenario = getScenario(scenarioId);
  if (!scenario) return null;

  const fakeHeaders = new Headers({ 'user-agent': scenario.ua });
  const startedAt = Date.now();
  const results: IngestResult[] = [];

  // Hit a trap matching the scenario's platform so the demo is brand-accurate.
  // If no trap exists for that platform yet, provision a clearly-labelled sandbox trap once.
  const traps = await store.listTraps();
  let trap: Trap | null =
    traps.find((t) => t.platform === scenario.platform && t.active) ?? traps.find((t) => t.platform === scenario.platform) ?? null;
  if (!trap) {
    const platform = getPlatform(scenario.platform);
    const { createTrap } = await import('./traps');
    const { trap: created } = await createTrap(store, {
      label: `${platform.name} sandbox (simulator)`,
      platform: scenario.platform,
      note: 'Auto-created by the stealer simulator. Safe to pause or delete.',
    });
    trap = created ?? traps.find((t) => t.active) ?? traps[0] ?? null;
  }
  if (!trap) return null;

  const baseFp: ClientFingerprint = { ...scenario.fingerprint };
  const baseData = {
    simulated: true,
    channel: baseFp.channel ?? 'form',
    __simGeo: scenario.geo,
    fingerprint: baseFp,
  };

  // The simulator's fake bot is a direct HTTP client: if the trap has a
  // proof-of-work gate on, it does NOT solve it — which is exactly what a
  // naive stealer does, and should trigger `captcha-bypass`.
  const captcha = trap.captcha ? { present: false } : undefined;

  for (const step of scenario.steps) {
    const res = await ingestEvent(store, fakeHeaders, {
      slug: trap.slug,
      type: step.type,
      at: startedAt + step.atMs,
      data: { ...baseData, ...(step.data ?? {}) },
      simulated: true,
      simIp: scenario.geo.ip,
      simGeoHints: { timezoneOffsetMin: scenario.tzOffsetMin },
      captcha: step.type === 'submit' ? captcha : undefined,
    });
    results.push(res);
  }

  if (scenario.submit) {
    const submitAt = startedAt + scenario.delayMs;
    const isDirect = scenario.submit.directPost === true;
    const res = await ingestEvent(store, fakeHeaders, {
      slug: trap.slug,
      type: 'submit',
      at: submitAt,
      data: {
        ...baseData,
        simulated: true,
        channel: isDirect ? 'direct-post' : 'form',
        via: isDirect ? 'direct-post' : 'form',
        identity: scenario.submit.identity,
        secret: scenario.submit.secret,
        fingerprint: { ...baseFp, channel: isDirect ? 'direct-post' : 'form' },
      },
      simulated: true,
      simIp: scenario.geo.ip,
      simGeoHints: { timezoneOffsetMin: scenario.tzOffsetMin },
      captcha: trap.captcha ? { present: false } : undefined,
    });
    results.push(res);
  }

  return { scenario, results };
}
