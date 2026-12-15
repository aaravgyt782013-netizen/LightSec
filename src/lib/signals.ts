import type { SignalDef, SignalId } from './types';

/**
 * Every signal is a heuristics-based indicator that the visitor is not a
 * human using a normal browser. None of them is a proof on its own — the
 * dossier shows the evidence so the account owner can judge.
 */
export const SIGNALS: Record<SignalId, SignalDef> = {
  headless: {
    id: 'headless',
    label: 'Headless browser detected',
    description: 'No GPU info, software-only WebGL renderer, or impossible browser APIs.',
    weight: 22,
  },
  automation: {
    id: 'automation',
    label: 'Automation framework',
    description: 'Navigator/webdriver/chrome runtime fingerprints typical of Selenium, Puppeteer, Playwright.',
    weight: 26,
  },
  webdriver: {
    id: 'webdriver',
    label: 'WebDriver flag exposed',
    description: 'navigator.webdriver is true — the browser is being driven by automation.',
    weight: 30,
  },
  datacenter: {
    id: 'datacenter',
    label: 'Datacenter / cloud IP',
    description: 'The IP belongs to a hosting provider (AWS, GCP, OVH, Hetzner…), not a home connection.',
    weight: 18,
  },
  proxy: {
    id: 'proxy',
    label: 'Proxy / VPN exit node',
    description: 'The IP is flagged as a proxy, VPN or relay by the geo provider.',
    weight: 14,
  },
  tor: {
    id: 'tor',
    label: 'Tor / anonymity network',
    description: 'The IP is part of an anonymity network.',
    weight: 20,
  },
  vm: {
    id: 'vm',
    label: 'VM / sandbox fingerprint',
    description: 'Renderer string points at a virtual GPU (VMware, VirtualBox, QEMU, SwiftShader).',
    weight: 14,
  },
  'no-gpu': {
    id: 'no-gpu',
    label: 'No GPU / software renderer',
    description: 'WebGL is unavailable or uses a software rasterizer — typical of bots in containers.',
    weight: 12,
  },
  framework: {
    id: 'framework',
    label: 'Stealer-framework behaviour',
    description: 'Reads bait localStorage keys, autofills every field, or submits without human input.',
    weight: 24,
  },
  'fast-bot': {
    id: 'fast-bot',
    label: 'Inhuman speed',
    description: 'Submitted the form within milliseconds of page load, with no pointer activity.',
    weight: 16,
  },
  'small-screen': {
    id: 'small-screen',
    label: 'Odd screen/viewport',
    description: 'Viewport size does not match the claimed device or is unusually small.',
    weight: 8,
  },
  'no-mouse': {
    id: 'no-mouse',
    label: 'Zero pointer events',
    description: 'No mouse/pointer movement or touch events were recorded before submission.',
    weight: 12,
  },
  'foreign-tz': {
    id: 'foreign-tz',
    label: 'Timezone / geo mismatch',
    description: 'Browser timezone does not match the IP geolocation (common with VPNs and proxies).',
    weight: 10,
  },
  replay: {
    id: 'replay',
    label: 'Repeat offender',
    description: 'This IP or fingerprint hash has hit traps before.',
    weight: 12,
  },
  'first-visit-stealer': {
    id: 'first-visit-stealer',
    label: 'Drive-by credential theft',
    description: 'Submitted credentials without ever viewing the page interactively.',
    weight: 14,
  },
  'empty-ua': {
    id: 'empty-ua',
    label: 'Missing user agent',
    description: 'Request carried no or obviously spoofed User-Agent header.',
    weight: 10,
  },
  'headless-ua': {
    id: 'headless-ua',
    label: 'Bot User-Agent string',
    description: 'User-Agent contains HeadlessChrome, Puppeteer, Playwright, PhantomJS, curl, python-requests, etc.',
    weight: 28,
  },
  'ua-mismatch': {
    id: 'ua-mismatch',
    label: 'User-Agent / client mismatch',
    description: 'The browser claims a different engine or OS than navigator.userAgentData / navigator.appVersion / platform reveal — a classic spoofed-UA stealth plugin artefact.',
    weight: 18,
  },
  'canvas-mismatch': {
    id: 'canvas-mismatch',
    label: 'Spoofed canvas fingerprint',
    description: 'The client reported a canvas fingerprint that does not match the value the page actually computed, indicating a fingerprint-spoofing patch is active.',
    weight: 16,
  },
  'captcha-bypass': {
    id: 'captcha-bypass',
    label: 'Bypassed proof-of-work challenge',
    description: 'The trap served a proof-of-work field; it was missing, wrong, too old, or solved faster than a human could — automation submitted straight past it.',
    weight: 18,
  },
  canary: {
    id: 'canary',
    label: 'Canary token triggered',
    description: 'A hidden canary URL planted only for bots was requested. No human link points at it.',
    weight: 30,
  },
};

export const SIGNAL_LIST: SignalDef[] = Object.values(SIGNALS);

/** DNA palette — each segment color maps to a signal family in the UI. */
export const DNA_COLORS = {
  headless: '#ff4d6d',
  automation: '#ff7a45',
  network: '#ffd166',
  behavior: '#5ad1ff',
  identity: '#b388ff',
  device: '#5eead4',
  hygiene: '#94a3b8',
} as const;

export function riskLevel(score: number): 'low' | 'medium' | 'high' | 'critical' {
  if (score >= 80) return 'critical';
  if (score >= 55) return 'high';
  if (score >= 30) return 'medium';
  return 'low';
}

export const RISK_META: Record<
  'low' | 'medium' | 'high' | 'critical',
  { label: string; color: string; bg: string; description: string }
> = {
  low: {
    label: 'Low risk',
    color: '#34d399',
    bg: 'rgba(52,211,153,0.12)',
    description: 'Likely a curious human or a very weak scraper.',
  },
  medium: {
    label: 'Medium risk',
    color: '#fbbf24',
    bg: 'rgba(251,191,36,0.12)',
    description: 'Several anti-human signals. Worth a look but not conclusive.',
  },
  high: {
    label: 'High risk',
    color: '#fb923c',
    bg: 'rgba(251,146,60,0.14)',
    description: 'Strong evidence of an automated credential stealer.',
  },
  critical: {
    label: 'Critical',
    color: '#f43f5e',
    bg: 'rgba(244,63,94,0.16)',
    description: 'Confident match for a stealer bot / infostealer pipeline.',
  },
};
