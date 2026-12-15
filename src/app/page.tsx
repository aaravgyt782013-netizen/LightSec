import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bot,
  Check,
  Eye,
  Fingerprint,
  Globe2,
  KeyRound,
  Link2,
  Lock,
  MousePointerClick,
  QrCode,
  Radar,
  ScanFace,
  ShieldAlert,
  ShieldCheck,
  Skull,
  Zap,
} from 'lucide-react';
import { PlatformIcon } from '@/components/platform-icon';
import { DnaPanel } from '@/components/dna-panel';
import { Logo, LogoMark } from '@/components/logo';
import { RiskBadge } from '@/components/ui/risk-badge';
import { RiskRing } from '@/components/risk-ring';
import { ThreatDna } from '@/components/threat-dna';
import { BRAND_ICONS } from '@/lib/brandIcons';
import { CANARY_IDS } from '@/lib/canary';
import { PLATFORMS } from '@/lib/platforms';
import { SAMPLE_DOSSIER } from '@/lib/sample';
import { RISK_META, SIGNAL_LIST } from '@/lib/signals';
import { renderHoneypot } from '@/lib/honeypot';
import { formatDuration } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const STEPS = [
  {
    n: '01',
    title: 'Create a decoy trap',
    body: 'Pick the account you want to protect. LightSec mints a realistic decoy sign-in page with a unique link — it looks like the real thing to a bot and to a curious human.',
    icon: Link2,
  },
  {
    n: '02',
    title: 'Share the link, never your password',
    body: 'Put the trap link on your public profile, in your bio, or leave it where scrapers and impersonators look. Anyone who visits and tries to log in is touching a honeypot.',
    icon: QrCode,
  },
  {
    n: '03',
    title: 'The stealer walks into the trap',
    body: 'The moment a bot reads the bait cookies, autofills the form, or submits without a single mouse event, LightSec fingerprints it: IP, network, browser, automation framework, timing.',
    icon: Bot,
  },
  {
    n: '04',
    title: 'Read the dossier',
    body: 'You get the stealer’s full dossier: geolocation, ISP, device fingerprint, threat DNA and every signal that gave them away. The password they stole was a decoy.',
    icon: ScanFace,
  },
];

const FEATURES = [
  {
    icon: Fingerprint,
    title: 'Honeytoken traps for any account',
    body: 'Instagram, Gmail, Discord, GitHub and more — plus a custom portal for anything else. The decoy page plants honeytoken cookies and localStorage keys that only a script would touch.',
  },
  {
    icon: Radar,
    title: `${SIGNAL_LIST.length}-signal stealer detection`,
    body: 'Headless browser checks, WebDriver flags, automation framework artefacts, datacenter ASNs, VPN exits, GPU renderers, timezone mismatches, spoofed-UA/canvas mismatches and inhuman timing.',
  },
  {
    icon: Globe2,
    title: 'A dossier, not just an alert',
    body: 'IP, city, ISP, ASN, browser, OS, screen, canvas hash, time on trap, and the exact decoy credentials the stealer tried to take.',
  },
  {
    icon: Activity,
    title: 'Threat DNA',
    body: 'Every attacker gets a compact fingerprint across Automation, Headless, Network, Behaviour, Identity and Device. Recognise the same crew across accounts at a glance.',
  },
  {
    icon: Zap,
    title: 'Instant alerts',
    body: 'Watch the live map from the dashboard, or point a webhook at Discord, Slack or your own server and get pinged the second a high-risk dossier lands.',
  },
  {
    icon: Lock,
    title: 'No real secrets, by design',
    body: 'The trap never asks for — and never verifies — a real password. The secret field is a decoy, and the only credential a stealer walks away with is bait.',
  },
];

const STACK_NOTES = [
  { k: 'Trap you', v: 'Plant a decoy, never your real password' },
  { k: 'Stealer gets', v: 'A poisoned decoy secret and honeytoken cookies' },
  { k: 'You get', v: 'IP, network, device, signals and Threat DNA' },
];

export default async function HomePage() {
  // Render a live preview of the honeypot page in an iframe (self-contained HTML).
  const demoPreview = renderHoneypot({
    id: 'demo',
    slug: 'demo',
    label: 'Instagram decoy',
    platform: 'instagram',
    decoyIdentity: 'aarav.official_',
    decoyEmail: 'aarav.kumar@mail.com',
    createdAt: 0,
    active: true,
    views: 0,
    submissions: 0,
    uniqueVisitors: 0,
  });
  const previewDoc = demoPreview.replace('<form id="ls-form"', '<form id="ls-form" onsubmit="return false"');

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Backdrop */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 grid-bg [mask-image:radial-gradient(ellipse_75%_55%_at_50%_0%,#000_55%,transparent_100%)]" />
        <div className="absolute -top-40 left-1/2 h-[42rem] w-[72rem] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(184,240,61,0.13),transparent_62%)]" />
        <div className="absolute right-[-12rem] top-[28rem] h-[34rem] w-[34rem] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(61,214,245,0.10),transparent_65%)]" />
        <div className="absolute left-[-10rem] top-[62rem] h-[34rem] w-[34rem] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(179,136,255,0.08),transparent_65%)]" />
      </div>

      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-ink-700/60 bg-ink-950/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-7 md:flex">
            <a href="#how" className="text-sm text-mist-300 transition-colors hover:text-mist-100">How it works</a>
            <a href="#dossier" className="text-sm text-mist-300 transition-colors hover:text-mist-100">Dossier</a>
            <a href="#signals" className="text-sm text-mist-300 transition-colors hover:text-mist-100">Signals</a>
            <a href="#stack" className="text-sm text-mist-300 transition-colors hover:text-mist-100">Protect an account</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/app" className="btn btn-ghost btn-sm sm:btn">
              <Radar className="h-4 w-4" />
              <span className="hidden sm:inline">Open dashboard</span>
              <span className="sm:hidden">Dashboard</span>
            </Link>
            <Link href="/app/traps" className="btn btn-primary btn-sm sm:btn">
              <ShieldCheck className="h-4 w-4" />
              Create a trap
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative mx-auto max-w-7xl px-4 pb-16 pt-14 sm:px-6 sm:pt-20 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-[1.08fr_0.92fr]">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-signal/25 bg-signal/[0.07] px-3 py-1.5">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping-slow rounded-full bg-signal opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-signal" />
              </span>
              <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-signal">Honeytoken trap network</span>
            </div>

            <h1 className="mt-6 text-[2.6rem] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-6xl lg:text-[4.2rem]">
              Let them try to steal
              <br />
              your password.
              <br />
              <span className="text-gradient">You leave with a dossier.</span>
            </h1>

            <p className="mt-6 max-w-xl text-[1.05rem] leading-relaxed text-mist-300">
              LightSec plants realistic decoy sign-in traps for your social accounts. The link looks like the real
              thing to a credential stealer — so the bot fills it in, trips the honeytokens, and gets fingerprinted:
              IP, network, device, automation framework and all. The password it walks away with is bait.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/app/traps" className="btn btn-primary h-12 px-6 text-[0.95rem]">
                <Zap className="h-4 w-4" />
                Create your first trap
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/app" className="btn btn-ghost h-12 px-5 text-[0.95rem]">
                <Radar className="h-4 w-4 text-signal" />
                See the live dashboard
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-mist-400">
              <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-ok" /> No real passwords ever collected</span>
              <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-ok" /> Works for any account</span>
              <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-ok" /> Simulator included</span>
            </div>
          </div>

          {/* Hero visual: live-looking dossier card */}
          <div className="relative">
            <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-[radial-gradient(ellipse_at_center,rgba(184,240,61,0.12),transparent_70%)]" />
            <div className="panel noise relative overflow-hidden p-5 shadow-[0_40px_100px_-40px_rgba(0,0,0,0.9)]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-danger" />
                  <span className="h-2.5 w-2.5 rounded-full bg-warn" />
                  <span className="h-2.5 w-2.5 rounded-full bg-ok" />
                  <span className="ml-2 font-mono text-[11px] text-mist-400">dossier · live capture</span>
                </div>
                <span className="chip border-danger/30 text-danger">
                  <span className="h-1.5 w-1.5 animate-pulse-slow rounded-full bg-danger" />
                  CRITICAL
                </span>
              </div>

              <div className="mt-4 flex items-start gap-4">
                <RiskRing score={SAMPLE_DOSSIER.riskScore} level={SAMPLE_DOSSIER.riskLevel} size={108} stroke={8} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <PlatformIcon platform="instagram" size={24} />
                    <span className="truncate text-sm font-medium text-mist-100">Instagram decoy trap</span>
                  </div>
                  <div className="mt-2 font-mono text-[13px] text-mist-200">88.99.44.17</div>
                  <div className="mt-1 text-xs text-mist-400">Nuremberg, Germany · Hetzner Online GmbH</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className="chip">Headless Chrome</span>
                    <span className="chip">Linux</span>
                    <span className="chip">AS24940</span>
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between text-[11px] text-mist-400">
                  <span className="font-mono uppercase tracking-wider">Threat DNA</span>
                  <span className="font-mono">8 signals tripped</span>
                </div>
                <div className="mt-2">
                  <ThreatDna dna={SAMPLE_DOSSIER.dna} height={12} />
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2">
                {[
                  { label: 'Decoy secret stolen', value: SAMPLE_DOSSIER.evidence[1].value, bad: true },
                  { label: 'Time on trap', value: formatDuration(SAMPLE_DOSSIER.timeOnTrapMs), bad: true },
                  { label: 'Pointer events', value: '0', bad: true },
                  { label: 'Automation flags', value: 'playwright + webdriver', bad: true },
                ].map((item) => (
                  <div key={item.label} className="rounded-lg border border-ink-700 bg-ink-950/60 px-3 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-mist-400">{item.label}</div>
                    <div className="mt-0.5 truncate font-mono text-xs text-mist-100">{item.value}</div>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between rounded-lg border border-ink-700 bg-ink-900/70 px-3 py-2">
                <span className="font-mono text-[11px] text-mist-400">same crew, same DNA →</span>
                <span className="font-mono text-[11px] text-signal">matched 3 prior dossiers</span>
              </div>
            </div>

            {/* Floating chips */}
            <div className="animate-float absolute -left-5 top-24 hidden rounded-xl border border-ink-600 bg-ink-900/95 px-3 py-2 shadow-xl backdrop-blur sm:block">
              <div className="flex items-center gap-2">
                <Skull className="h-4 w-4 text-danger" />
                <span className="font-mono text-[11px] text-mist-200">navigator.webdriver = true</span>
              </div>
            </div>
            <div className="animate-float absolute -right-3 bottom-24 hidden rounded-xl border border-ink-600 bg-ink-900/95 px-3 py-2 shadow-xl backdrop-blur [animation-delay:1.6s] sm:block">
              <div className="flex items-center gap-2">
                <MousePointerClick className="h-4 w-4 text-cyan-glow" />
                <span className="font-mono text-[11px] text-mist-200">0 pointer events · 412 ms</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Signal marquee */}
      <section className="border-y border-ink-800/80 bg-ink-900/40 py-4">
        <div className="relative flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
          <div className="flex shrink-0 animate-marquee items-center gap-8 pr-8">
            {[...SIGNAL_LIST, ...SIGNAL_LIST].map((s, i) => (
              <span key={`${s.id}-${i}`} className="inline-flex shrink-0 items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-mist-400">
                <span className="h-1 w-1 rounded-full bg-signal/70" />
                {s.label}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <div className="eyebrow">How it works</div>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            A trap the stealer walks into <span className="text-mist-400">— not a wall it bounces off.</span>
          </h2>
          <p className="mt-4 text-mist-300">
            Security tools usually tell you a breach happened after the fact. LightSec flips it: you leave a
            believable decoy where thieves look, and the moment they touch it you get everything about them.
          </p>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {STEPS.map((step) => (
            <div key={step.n} className="panel panel-hover relative p-5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-3xl font-semibold text-ink-500">{step.n}</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-ink-600 bg-ink-900/70 text-signal">
                  <step.icon className="h-4 w-4" />
                </span>
              </div>
              <h3 className="mt-4 text-[1.02rem] font-semibold text-mist-100">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-mist-400">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Trap preview + dossier */}
      <section id="dossier" className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
          <div>
            <div className="eyebrow">The trap, up close</div>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-[2.35rem]">
              It looks like a login page.
              <br />
              <span className="text-mist-400">It’s a cage with a camera.</span>
            </h2>
            <p className="mt-4 max-w-lg text-mist-300">
              Every trap is a realistic sign-in page for the account you’re protecting — with two hidden
              honeypots a human never touches:
            </p>
            <ul className="mt-5 space-y-3">
              {[
                ['Bait cookies & storage', 'Honeytoken session keys are planted on load. Reading them is something only a script does — and it fires a trap event the instant it happens.'],
                ['Automation & device checks', 'WebDriver flags, headless renderers, Playwright/Selenium artefacts and impossible timing are all detected client-side and server-side.'],
                ['A decoy secret field', 'Whatever gets typed or autofilled is captured as evidence — and it was never a real password.'],
              ].map(([title, body]) => (
                <li key={title} className="flex gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-signal/30 bg-signal/10 text-signal">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-mist-100">{title}</div>
                    <div className="mt-0.5 text-sm text-mist-400">{body}</div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-7 flex flex-wrap gap-2">
              {PLATFORMS.slice(0, 10).map((p) => (
                <span key={p.id} className="inline-flex items-center gap-1.5 rounded-lg border border-ink-700 bg-ink-900/70 px-2 py-1 text-[11px] text-mist-300">
                  <PlatformIcon platform={p.id} size={16} />
                  {p.name}
                </span>
              ))}
              <span className="chip">+ any custom portal</span>
            </div>
          </div>

          {/* Fake browser window containing the real honeypot page */}
          <div className="relative">
            <div className="absolute -inset-5 -z-10 rounded-[2rem] bg-[radial-gradient(ellipse_at_center,rgba(61,214,245,0.10),transparent_70%)]" />
            <div className="overflow-hidden rounded-2xl border border-ink-600 bg-ink-850 shadow-[0_40px_100px_-40px_rgba(0,0,0,0.9)]">
              <div className="flex items-center gap-3 border-b border-ink-700 bg-ink-900/80 px-4 py-2.5">
                <div className="flex gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-danger/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-warn/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-ok/80" />
                </div>
                <div className="flex flex-1 items-center gap-2 rounded-lg border border-ink-700 bg-ink-950/70 px-3 py-1.5">
                  <Lock className="h-3 w-3 text-mist-400" />
                  <span className="truncate font-mono text-[11px] text-mist-300">instagram.com/accounts/login</span>
                  <span className="ml-auto hidden shrink-0 rounded border border-danger/30 bg-danger/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-danger sm:block">
                    LightSec decoy
                  </span>
                </div>
              </div>
              <div className="relative bg-[#f5f7fb]">
                <iframe
                  title="LightSec decoy sign-in preview"
                  srcDoc={previewDoc}
                  sandbox=""
                  tabIndex={-1}
                  aria-hidden="true"
                  className="pointer-events-none h-[420px] w-full border-0"
                />
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-gradient-to-t from-ink-950 via-ink-950/85 to-transparent px-4 pb-3 pt-10">
                  <span className="font-mono text-[11px] text-mist-300">Honeytokens armed · pointer tracker on</span>
                  <span className="chip border-signal/30 text-signal">sandboxed preview</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dossier anatomy */}
      <section id="signals" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <div className="eyebrow">The dossier</div>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              Everything about the person <span className="text-mist-400">who tried to rob you.</span>
            </h2>
            <p className="mt-4 max-w-lg text-mist-300">
              A LightSec dossier is assembled in real time from what the trap sees and what the visitor leaks.
              It is evidence you can act on: report the IP to their host, block the ASN, or recognise the same
              crew returning.
            </p>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {[
                ['Identity of the machine', 'Browser, OS, screen, cores, WebGL renderer, canvas hash, timezone'],
                ['Identity of the network', 'IP, city, region, ISP, ASN, datacenter / VPN classification'],
                ['Identity of the behaviour', 'Pointer events, time on trap, bait reads, submission path'],
                ['Evidence captured', 'The decoy identity and decoy secret the stealer tried to take'],
              ].map(([title, body]) => (
                <div key={title} className="rounded-xl border border-ink-700 bg-ink-900/50 p-4">
                  <div className="text-sm font-semibold text-mist-100">{title}</div>
                  <div className="mt-1 text-xs leading-relaxed text-mist-400">{body}</div>
                </div>
              ))}
            </div>

            <div className="mt-6 rounded-2xl border border-signal/20 bg-signal/[0.05] p-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-signal" />
                <div className="text-sm text-mist-300">
                  <span className="font-semibold text-mist-100">The part that matters:</span> a stealer that hits this trap
                  gets a secret that was never yours. Even if it tries the same password on the real site, it fails.
                </div>
              </div>
            </div>
          </div>

          {/* Full dossier sample */}
          <div className="panel overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-700 px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm text-mist-100">{SAMPLE_DOSSIER.id}</span>
                  <RiskBadge level={SAMPLE_DOSSIER.riskLevel} size="sm" />
                </div>
                <div className="mt-1 font-mono text-[11px] text-mist-400">captured from an Instagram decoy trap</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="chip">DE · Nuremberg</span>
                <span className="chip">Hetzner · AS24940</span>
              </div>
            </div>

            <div className="grid gap-5 p-5 md:grid-cols-[180px_1fr]">
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-ink-700 bg-ink-950/60 p-4">
                <RiskRing score={SAMPLE_DOSSIER.riskScore} level={SAMPLE_DOSSIER.riskLevel} size={110} stroke={8} />
                <div className="w-full space-y-1.5 text-center">
                  <div className="font-mono text-xs text-mist-200">88.99.44.17</div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-mist-400">Hetzner Online GmbH</div>
                </div>
              </div>

              <div>
                <DnaPanel dna={SAMPLE_DOSSIER.dna} />
              </div>
            </div>

            <div className="border-t border-ink-700 px-5 py-4">
              <div className="eyebrow mb-3">Signals that fired</div>
              <div className="flex flex-wrap gap-2">
                {SAMPLE_DOSSIER.signals.slice(0, 8).map((sig) => (
                  <span
                    key={sig.id}
                    title={sig.detail ?? sig.label}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-ink-600 bg-ink-900/70 px-2.5 py-1 text-[11px] text-mist-200"
                  >
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: RISK_META[SAMPLE_DOSSIER.riskLevel].color }} />
                    {sig.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature grid */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <div className="eyebrow">What’s in the box</div>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Built to turn thieves into leads.</h2>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="panel panel-hover p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-ink-600 bg-ink-900/70 text-signal">
                <f.icon className="h-4.5 w-4.5" size={18} />
              </span>
              <h3 className="mt-4 text-[1.02rem] font-semibold text-mist-100">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-mist-400">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Protect any account stack */}
      <section id="stack" className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="panel relative overflow-hidden p-6 sm:p-10">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(184,240,61,0.16),transparent_70%)]" />
          <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
            <div>
              <div className="eyebrow">Put LightSec around any account</div>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-[2.3rem]">
                One link per account. <span className="text-mist-400">That’s the whole setup.</span>
              </h2>
              <p className="mt-4 max-w-xl text-mist-300">
                Instagram, Gmail, Discord, GitHub, your bank’s customer portal — if it has a login, LightSec can
                wrap a decoy trap around it. Create a trap for each account you care about, and put the link
                wherever a thief would look for you.
              </p>

              <div className="mt-6 space-y-3">
                {STACK_NOTES.map((row) => (
                  <div key={row.k} className="flex items-center gap-3 rounded-xl border border-ink-700 bg-ink-950/50 px-4 py-3">
                    <span className="w-28 shrink-0 font-mono text-[11px] uppercase tracking-wider text-mist-400">{row.k}</span>
                    <span className="text-sm text-mist-200">{row.v}</span>
                  </div>
                ))}
              </div>

              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/app/traps" className="btn btn-primary">
                  <KeyRound className="h-4 w-4" />
                  Create a trap for an account
                </Link>
                <Link href="/app/simulator" className="btn btn-ghost">
                  <Bot className="h-4 w-4 text-cyan-glow" />
                  Watch a stealer get caught
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="space-y-3">
              {[
                { icon: ShieldAlert, label: 'Real credential thief', target: 'Your trap link', you: 'A full dossier', color: '#f43f5e' },
                { icon: Eye, label: 'Curious human', target: 'Your trap link', you: 'A low-risk log entry', color: '#34d399' },
                { icon: Bot, label: 'Scraper farm', target: 'Your trap link', you: 'A threat-DNA match across accounts', color: '#fb923c' },
              ].map((row) => (
                <div key={row.label} className="flex items-center gap-3 rounded-xl border border-ink-700 bg-ink-900/60 p-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg" style={{ background: `${row.color}1a`, color: row.color }}>
                    <row.icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-mist-100">{row.label}</div>
                    <div className="truncate font-mono text-[11px] text-mist-400">{row.target} → {row.you}</div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-mist-400" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Defence in depth */}
      <section id="hardening" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <div className="eyebrow">Hardening</div>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            A trap protects your accounts. <span className="text-mist-400">These protect the trap.</span>
          </h2>
          <p className="mt-4 text-mist-300">
            LightSec is secured like the security product it is. Everything below is on by default — no extra services,
            no third-party scripts, no tracking.
          </p>
        </div>

        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              t: 'Encrypted capture vault',
              b: 'Decoy identities and secrets are sealed with AES-256-GCM the moment they are captured. Lists and APIs only ever see masked values; plaintext is decrypted just-in-time on the owner’s dossier page.',
            },
            {
              t: 'Magic sign-in & setup links',
              b: 'Short-lived one-time links signed from the server’s own environment unlock the dashboard in one click — even if the password form is inconvenient or hydration fails.',
            },
            {
              t: 'Progressive sign-in lockout',
              b: 'Failed sign-ins are rate-limited per IP, then locked out progressively: 30 s, 1 min, 5 min, 15 min. Every attempt lands in the audit log.',
            },
            {
              t: 'Two-factor sign-in (TOTP)',
              b: 'Add LIGHTSEC_TOTP_SECRET and sign-in also requires a 6-digit authenticator code (RFC 6238, ±30 s tolerance).',
            },
            {
              t: 'Session hardening',
              b: 'Signed, expiring session cookies (7 days) with a server-side revocation floor: “sign out everywhere” kills every device instantly.',
            },
            {
              t: 'CSRF + same-origin guard',
              b: 'Every state-changing dashboard API checks Origin and Sec-Fetch-Site, plus per-IP rate limits with Retry-After.',
            },
            {
              t: 'Strict security headers',
              b: 'Nonce-free strict CSP, HSTS with preload, X-Frame-Options, nosniff, cross-origin isolation, and no-store on every private response.',
            },
            {
              t: 'Canary tokens',
              b: 'Hidden canary URLs planted in robots.txt, invisible anchors, HTML comments and response headers. Only bots that scrape or walk hidden links request them.',
            },
            {
              t: 'Tamper-evident audit log',
              b: 'Sign-ins, lockouts, trap changes, deletions and blocked cross-origin calls are appended to a security log you can review from the Security center.',
            },
            {
              t: 'Signed webhook alerts',
              b: 'Every alert can carry X-LightSec-Signature (HMAC-SHA256) and X-LightSec-Timestamp so your receiver can verify it truly came from LightSec.',
            },
            {
              t: 'Proof-of-work gate',
              b: 'An optional per-trap hash puzzle (~0.2 s for a human). Bots that skip it or solve it in under 15 ms fire the captcha-bypass signal.',
            },
            {
              t: `Spoof detection (${SIGNAL_LIST.length} signals)`,
              b: 'UA vs userAgentData/platform mismatch, canvas-hash tampering, impossible timings, zero pointer events, datacenter ASNs and more.',
            },
          ].map((f) => (
            <div key={f.t} className="rounded-2xl border border-ink-700 bg-ink-900/40 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-mist-100">
                <Check className="h-3.5 w-3.5 text-signal" />
                {f.t}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-mist-400">{f.b}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-signal/25 bg-[linear-gradient(160deg,rgba(184,240,61,0.12),rgba(61,214,245,0.06)_55%,rgba(5,7,12,0))] p-8 text-center sm:p-14">
          <div className="pointer-events-none absolute inset-0 grid-bg opacity-40 [mask-image:radial-gradient(ellipse_60%_60%_at_50%_50%,#000,transparent)]" />
          <LogoMark size={44} className="mx-auto" />
          <h2 className="mt-5 text-3xl font-semibold tracking-tight sm:text-5xl">Stop losing accounts. Start collecting dossiers.</h2>
          <p className="mx-auto mt-4 max-w-2xl text-mist-300">
            Spin up a decoy trap in under a minute, run the built-in stealer simulator, and watch a bot’s entire
            fingerprint land on your dashboard.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href="/app/traps" className="btn btn-primary h-12 px-6 text-[0.95rem]">
              <ShieldCheck className="h-4 w-4" />
              Create a trap now
            </Link>
            <Link href="/app/simulator" className="btn btn-ghost h-12 px-5 text-[0.95rem]">
              <Skull className="h-4 w-4 text-danger" />
              Run the stealer simulator
            </Link>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-mist-400">
            <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-ok" /> Free to self-host</span>
            <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-ok" /> No real credentials collected</span>
            <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-ok" /> {SIGNAL_LIST.length} detection signals</span>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-ink-800">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8 md:flex-row md:items-center md:justify-between">
          <div>
            <Logo />
            <p className="mt-3 max-w-md text-xs leading-relaxed text-mist-400">
              LightSec is a honeytoken trap network. Decoy pages never verify or store real credentials. Use it to
              protect your own accounts and to study the people who try to steal them.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-mist-400">
            <Link href="/app" className="transition-colors hover:text-mist-100">Dashboard</Link>
            <Link href="/app/traps" className="transition-colors hover:text-mist-100">Traps</Link>
            <Link href="/app/simulator" className="transition-colors hover:text-mist-100">Simulator</Link>
            <Link href="/app/settings" className="transition-colors hover:text-mist-100">Alerts</Link>
            <span className="font-mono text-[11px] text-ink-500">LightSec · built for defen{'\u200B'}ders</span>
          </div>
        </div>
      </footer>

      {/* Canary token (hidden from humans, irresistible to scrapers): a 1px invisible anchor and a source comment. */}
      <a href={`/c/${CANARY_IDS.spider.key}`} aria-hidden="true" tabIndex={-1} rel="nofollow" style={{ position: 'absolute', left: '-9999px', top: 'auto', width: '1px', height: '1px', overflow: 'hidden', opacity: 0 }}>internal index</a>
      {/* LightSec canary token — automated crawlers that harvest hidden links will request /c/${CANARY_IDS.header.key} and be filed in a dossier. */}
    </div>
  );
}
