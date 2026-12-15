export type PlatformId =
  | 'instagram'
  | 'facebook'
  | 'tiktok'
  | 'snapchat'
  | 'x'
  | 'discord'
  | 'telegram'
  | 'whatsapp'
  | 'gmail'
  | 'youtube'
  | 'github'
  | 'google'
  | 'generic';

export type EventType =
  | 'visit'
  | 'submit'
  | 'mousemove'
  | 'click'
  | 'heartbeat'
  | 'leave'
  | 'trap';

export interface PlatformDef {
  id: PlatformId;
  name: string;
  tagline: string;
  category: 'social' | 'messaging' | 'email' | 'dev' | 'generic';
  /** Placeholder for the decoy password field on the honeypot page. */
  secretLabel: string;
  /** A believable plausible decoy word (the stealer steals this, never anything real). */
  decoyWord: string;
  /** Honeypot lookup field label + plausible decoy value. */
  lookup?: { label: string; decoy: string; placeholder: string };
  /** LocalStorage / session keys a stealer script would scrape on this domain. */
  baitKeys: string[];
  accent: string;
  accentSoft: string;
  /** Hex color used for the icon tile. */
  brand: string;
  /** Primary call-to-action verb on the decoy sign-in card. */
  cta: string;
  /** Secondary line under the CTA. */
  footer: string;
  /** Path fragment used for the sign-in path on the honeypot. */
  path: string;
}

export type SignalId =
  | 'headless'
  | 'automation'
  | 'datacenter'
  | 'proxy'
  | 'webdriver'
  | 'vm'
  | 'no-gpu'
  | 'framework'
  | 'fast-bot'
  | 'small-screen'
  | 'no-mouse'
  | 'foreign-tz'
  | 'replay'
  | 'first-visit-stealer'
  | 'tor'
  | 'empty-ua'
  | 'headless-ua'
  | 'ua-mismatch'
  | 'canvas-mismatch'
  | 'captcha-bypass'
  | 'canary';

export interface SignalDef {
  id: SignalId;
  label: string;
  description: string;
  weight: number;
}

export interface SignalHit {
  id: SignalId;
  label: string;
  detail?: string;
  weight: number;
}

export interface GeoInfo {
  ip: string;
  country?: string;
  countryCode?: string;
  region?: string;
  city?: string;
  lat?: number;
  lon?: number;
  isp?: string;
  org?: string;
  asn?: string;
  timezone?: string;
  proxy?: boolean;
  hosting?: boolean;
  mobile?: boolean;
  source: 'provider' | 'headers' | 'unknown';
}

export interface BrowserInfo {
  userAgent: string;
  browser?: string;
  browserVersion?: string;
  os?: string;
  language?: string;
  languages?: string[];
  timezone?: string;
  screen?: string;
  viewport?: string;
  platform?: string;
  cores?: number;
  memory?: number;
  touch?: boolean;
  webgl?: string;
  webdriver?: boolean;
  canvasHash?: string;
  fonts?: string[];
}

export interface DnaSegment {
  label: string;
  color: string;
  weight: number;
}

export interface EvidenceItem {
  label: string;
  value: string;
  kind: 'captured' | 'observed' | 'derived';
}

export interface Dossier {
  id: string;
  trapId: string | null;
  trapSlug?: string | null;
  trapLabel?: string | null;
  platform?: PlatformId | null;
  ip: string;
  ipHash: string;
  geo: GeoInfo;
  browser: BrowserInfo;
  riskScore: number;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  signals: SignalHit[];
  dna: DnaSegment[];
  evidence: EvidenceItem[];
  createdAt: number;
  updatedAt: number;
  eventCount: number;
  firstEventType: EventType;
  timeOnTrapMs: number;
  submitted: boolean;
  meta: Record<string, unknown>;
}

export interface TrapEvent {
  id: string;
  trapId: string | null;
  trapSlug?: string | null;
  type: EventType;
  ip: string;
  ipHash: string;
  at: number;
  payload: Record<string, unknown>;
}

export interface Trap {
  id: string;
  slug: string;
  label: string;
  platform: PlatformId;
  decoyIdentity: string;
  decoyEmail: string;
  createdAt: number;
  active: boolean;
  note?: string;
  views: number;
  submissions: number;
  uniqueVisitors: number;
  /** When true the decoy page shows a proof-of-work challenge field that bots skip or solve instantly. */
  captcha?: boolean;
}

export interface TrapWithStats extends Trap {
  hits: number;
  dossiers: number;
  lastHitAt: number | null;
  topRisk: number;
  lastRiskLevel: Dossier['riskLevel'] | null;
}

export interface DailyCount {
  day: string;
  visits: number;
  submissions: number;
  dossiers: number;
}

export interface CountryCount {
  country: string;
  countryCode: string;
  count: number;
}

export interface Stats {
  totalDossiers: number;
  totalEvents: number;
  totalSubmissions: number;
  activeTraps: number;
  highRiskDossiers: number;
  uniqueAttackers: number;
  avgRisk: number;
  dossiers24h: number;
  topCountries: CountryCount[];
  daily: DailyCount[];
  dnaBreakdown: { label: string; color: string; value: number }[];
  topSignals: { id: string; label: string; count: number }[];
}

export interface AuditRecord {
  id: string;
  at: number;
  action: string;
  ip?: string;
  actor?: string;
  detail?: string;
  meta?: Record<string, unknown>;
}

export interface CaptureVaultInfo {
  /** True when LIGHTSEC_CAPTURE_KEY (or the dashboard password) is encrypting captured secrets at rest. */
  active: boolean;
  /** How many stored captures currently hold an encrypted secret. */
  encryptedCount: number;
  /** How many hold a plaintext secret (only possible when no key was configured at capture time). */
  plaintextCount: number;
}

export interface DashboardData {
  stats: Stats;
  traps: TrapWithStats[];
  dossiers: Dossier[];
  recentEvents: TrapEvent[];
  storage: 'kv' | 'sqlite' | 'memory';
  now: number;
  audit?: AuditRecord[];
  vault?: CaptureVaultInfo;
  canaries?: Array<{ key: string; label: string; placement: string; path: string; hits: number; lastHitAt: number | null }>;
}

export interface DossierDetail {
  dossier: Dossier;
  events: TrapEvent[];
  trap?: Trap | null;
  relatedIps: string[];
  timeline: { at: number; type: EventType; summary: string }[];
}

export interface AlertConfig {
  webhookUrl?: string;
  minRisk: number;
  enabled: boolean;
  /** Optional HMAC-SHA256 signing secret for webhook deliveries (X-LightSec-Signature). */
  webhookSecret?: string;
}

export interface AlertRecord {
  id: string;
  dossierId: string;
  at: number;
  channel: 'webhook' | 'dashboard';
  ok: boolean;
  detail?: string;
}
