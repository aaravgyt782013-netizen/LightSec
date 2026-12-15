import { buildDna, dnaGradient } from './dna';
import { SIGNALS, riskLevel } from './signals';
import type { Dossier, SignalHit, SignalId } from './types';

function hits(ids: SignalId[]): SignalHit[] {
  return ids
    .map((id) => ({ id, label: SIGNALS[id].label, description: SIGNALS[id].description, weight: SIGNALS[id].weight, detail: SAMPLE_DETAILS[id] }))
    .sort((a, b) => b.weight - a.weight);
}

const SAMPLE_DETAILS: Partial<Record<SignalId, string>> = {
  webdriver: 'navigator.webdriver === true',
  automation: '__playwright, cdc_adoQpoasnfa76pfcZLmcfl_',
  headless: 'HeadlessChrome/131 in User-Agent',
  'headless-ua': 'User-Agent matches “Headless Chrome”',
  'no-gpu': 'Software renderer: Google SwiftShader',
  datacenter: 'Hetzner Online GmbH · AS24940',
  'no-mouse': 'Submitted with zero pointer / keyboard / touch events',
  'fast-bot': 'Submitted 412ms after page load',
  framework: 'Read bait storage keys: ig_session, ds_user_id',
  'first-visit-stealer': 'Credential submission arrived without a prior human page view',
  replay: 'This IP has produced a prior dossier',
};

const now = Date.now();

export const SAMPLE_SIGNAL_IDS: SignalId[] = ['webdriver', 'automation', 'headless', 'no-gpu', 'datacenter', 'framework', 'no-mouse', 'fast-bot'];

export const SAMPLE_DOSSIER: Dossier = {
  id: 'dos_sample0001',
  trapId: 'trp_sample01',
  trapSlug: 'ig_demo',
  trapLabel: 'Instagram decoy',
  platform: 'instagram',
  ip: '88.99.44.17',
  ipHash: '3f9a1c0b7d2e4f88',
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
  browser: {
    userAgent:
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36',
    browser: 'Headless Chrome',
    browserVersion: '',
    os: 'Linux',
    language: 'en-US',
    languages: ['en-US', 'en'],
    timezone: 'Europe/Berlin',
    screen: '1280x720',
    viewport: '1280x600',
    platform: 'Linux x86_64',
    cores: 2,
    memory: 2,
    touch: false,
    webgl: 'Google SwiftShader',
    webdriver: true,
    canvasHash: 'a41f9c02',
  },
  riskScore: 100,
  riskLevel: 'critical',
  signals: hits(SAMPLE_SIGNAL_IDS),
  dna: buildDna(hits(SAMPLE_SIGNAL_IDS)),
  evidence: [
    { kind: 'captured', label: 'Decoy identity typed / read', value: 'aarav.official_' },
    { kind: 'captured', label: 'Decoy secret stolen', value: 'sunflower-cove-27' },
    { kind: 'captured', label: 'Capture method', value: 'Decoy form submission' },
    { kind: 'captured', label: 'Honeytoken cookies read', value: 'ig_session, ds_user_id' },
    { kind: 'observed', label: 'Browser', value: 'Headless Chrome' },
    { kind: 'observed', label: 'Operating system', value: 'Linux' },
    { kind: 'observed', label: 'Timezone', value: 'Europe/Berlin' },
    { kind: 'observed', label: 'Screen', value: '1280x720' },
    { kind: 'observed', label: 'Viewport', value: '1280x600' },
    { kind: 'observed', label: 'WebGL renderer', value: 'Google SwiftShader' },
    { kind: 'observed', label: 'Pointer / key events', value: '0 pointer · 0 key' },
    { kind: 'observed', label: 'Time on trap', value: '412 ms' },
    { kind: 'derived', label: 'Location', value: 'Nuremberg, Bavaria, Germany' },
    { kind: 'derived', label: 'ISP / organisation', value: 'Hetzner Online GmbH' },
    { kind: 'derived', label: 'ASN', value: 'AS24940' },
    { kind: 'derived', label: 'Network type', value: 'Datacenter / cloud' },
  ],
  createdAt: now - 1000 * 60 * 14,
  updatedAt: now - 1000 * 60 * 14 + 412,
  eventCount: 5,
  firstEventType: 'visit',
  timeOnTrapMs: 412,
  submitted: true,
  meta: {
    fingerprintHash: 'd91b2e77f0a4c6e1',
    pointerEvents: 0,
    keyEvents: 0,
    baitRead: ['ig_session', 'ds_user_id'],
    captured: [
      {
        identity: 'aarav.official_',
        secret: 'sunflower-cove-27',
        secretLength: 19,
        via: 'form',
        at: now - 1000 * 60 * 14 + 412,
      },
    ],
    simulated: false,
  },
};

export const SAMPLE_DNA_GRADIENT = dnaGradient(SAMPLE_DOSSIER.dna);
export const SAMPLE_RISK_LEVEL = riskLevel(SAMPLE_DOSSIER.riskScore);
