import { createHmac } from 'node:crypto';
import { BRAND_ICONS } from './brandIcons';
import { getPlatform } from './platforms';
import type { PlatformDef, Trap } from './types';

/**
 * Generates the standalone decoy sign-in page served at /r/<slug>.
 *
 * Rules for this page:
 *  - It NEVER talks to the real social network. Every request goes to
 *    /api/ingest on our own origin.
 *  - Fields are decoys: "identity" and "secret" hold whatever the visitor
 *    (or a stealer bot) types, and nothing is ever verified.
 *  - Honeytoken cookies + localStorage keys are planted so we can tell when
 *    a script scrapes them (a human would never read them).
 *  - Fingerprint + behaviour events are queued and sent via sendBeacon.
 */

interface Theme {
  page: string;
  card: string;
  cardBorder: string;
  text: string;
  sub: string;
  inputBg: string;
  inputBorder: string;
  inputText: string;
  buttonBg: string;
  buttonText: string;
  buttonHover: string;
  accent: string;
  radius: number;
  logoBg: string;
  logoColor: string;
  footer: string;
}

const LIGHT_THEME: Theme = {
  page: 'linear-gradient(160deg,#f5f7fb 0%,#e8edf6 100%)',
  card: '#ffffff',
  cardBorder: 'rgba(15,23,42,0.08)',
  text: '#0f172a',
  sub: '#64748b',
  inputBg: '#f8fafc',
  inputBorder: '#d7dee9',
  inputText: '#0f172a',
  buttonBg: '#111827',
  buttonText: '#ffffff',
  buttonHover: '#1f2937',
  accent: '#2563eb',
  radius: 18,
  logoBg: 'transparent',
  logoColor: '#0f172a',
  footer: '#94a3b8',
};

const THEMES: Record<string, Partial<Theme>> = {
  instagram: {
    page: 'linear-gradient(160deg,#fafafa 0%,#f1f3f8 100%)',
    card: '#ffffff',
    buttonBg: 'linear-gradient(90deg,#405de6,#5851db,#833ab4,#c13584,#e1306c,#fd1d1d)',
    buttonText: '#ffffff',
    accent: '#e1306c',
    radius: 14,
    logoColor: '#e1306c',
  },
  facebook: {
    page: 'linear-gradient(180deg,#1877f2 0%,#1877f2 220px,#f0f2f5 220px,#f0f2f5 100%)',
    card: '#ffffff',
    buttonBg: '#1877f2',
    buttonText: '#ffffff',
    accent: '#1877f2',
    radius: 10,
    logoColor: '#1877f2',
    footer: '#8a8d91',
  },
  tiktok: {
    page: 'radial-gradient(circle at 20% 10%,#1b1b1f 0%,#000 55%)',
    card: '#16161a',
    cardBorder: 'rgba(255,255,255,0.08)',
    text: '#f8fafc',
    sub: '#94a3b8',
    inputBg: '#0e0e11',
    inputBorder: 'rgba(255,255,255,0.14)',
    inputText: '#f8fafc',
    buttonBg: '#fe2c55',
    buttonText: '#ffffff',
    buttonHover: '#ff4468',
    accent: '#25f4ee',
    radius: 8,
    logoColor: '#25f4ee',
    footer: '#64748b',
  },
  snapchat: {
    page: 'linear-gradient(160deg,#fffc00 0%,#ffe600 100%)',
    card: '#ffffff',
    cardBorder: 'rgba(15,23,42,0.1)',
    text: '#111827',
    sub: '#475569',
    buttonBg: '#111827',
    buttonText: '#fffc00',
    accent: '#111827',
    radius: 24,
    logoColor: '#111827',
    footer: '#334155',
  },
  x: {
    page: '#000000',
    card: '#000000',
    cardBorder: 'rgba(255,255,255,0.14)',
    text: '#e7e9ea',
    sub: '#71767b',
    inputBg: '#0a0a0a',
    inputBorder: 'rgba(255,255,255,0.18)',
    inputText: '#e7e9ea',
    buttonBg: '#eff3f4',
    buttonText: '#0f1419',
    buttonHover: '#ffffff',
    accent: '#1d9bf0',
    radius: 999,
    logoColor: '#e7e9ea',
    footer: '#71767b',
  },
  discord: {
    page: 'linear-gradient(160deg,#404eed 0%,#5865f2 45%,#3c45a5 100%)',
    card: '#313338',
    cardBorder: 'rgba(255,255,255,0.06)',
    text: '#f2f3f5',
    sub: '#b5bac1',
    inputBg: '#1e1f22',
    inputBorder: '#111214',
    inputText: '#f2f3f5',
    buttonBg: '#5865f2',
    buttonText: '#ffffff',
    buttonHover: '#4752c4',
    accent: '#5865f2',
    radius: 10,
    logoColor: '#ffffff',
    footer: '#949ba4',
  },
  telegram: {
    page: 'linear-gradient(160deg,#2aabee 0%,#229ed9 60%,#1c8ac0 100%)',
    card: '#ffffff',
    buttonBg: '#2aabee',
    buttonText: '#ffffff',
    accent: '#2aabee',
    radius: 16,
    logoColor: '#2aabee',
  },
  whatsapp: {
    page: 'linear-gradient(160deg,#d9fdd3 0%,#e7fce3 45%,#f3f6f4 100%)',
    card: '#ffffff',
    buttonBg: '#25d366',
    buttonText: '#ffffff',
    buttonHover: '#1fbe5a',
    accent: '#25d366',
    radius: 16,
    logoColor: '#25d366',
    footer: '#667781',
  },
  gmail: {
    page: 'linear-gradient(160deg,#f8fafc 0%,#eef4fb 100%)',
    card: '#ffffff',
    buttonBg: '#1a73e8',
    buttonText: '#ffffff',
    buttonHover: '#1666cc',
    accent: '#1a73e8',
    radius: 28,
    logoColor: '#ea4335',
  },
  google: {
    page: 'linear-gradient(160deg,#f8fafc 0%,#eef4fb 100%)',
    card: '#ffffff',
    buttonBg: '#1a73e8',
    buttonText: '#ffffff',
    buttonHover: '#1666cc',
    accent: '#1a73e8',
    radius: 28,
    logoColor: '#4285f4',
  },
  youtube: {
    page: 'linear-gradient(160deg,#f9f9f9 0%,#eef0f4 100%)',
    card: '#ffffff',
    buttonBg: '#ff0033',
    buttonText: '#ffffff',
    buttonHover: '#e0002d',
    accent: '#ff0033',
    radius: 14,
    logoColor: '#ff0000',
  },
  github: {
    page: 'linear-gradient(160deg,#0d1117 0%,#161b22 100%)',
    card: '#161b22',
    cardBorder: 'rgba(240,246,252,0.1)',
    text: '#f0f6fc',
    sub: '#8b949e',
    inputBg: '#0d1117',
    inputBorder: 'rgba(240,246,252,0.15)',
    inputText: '#f0f6fc',
    buttonBg: '#238636',
    buttonText: '#ffffff',
    buttonHover: '#2ea043',
    accent: '#58a6ff',
    radius: 10,
    logoColor: '#f0f6fc',
    footer: '#8b949e',
  },
  generic: {
    page: 'linear-gradient(160deg,#0b1220 0%,#111c33 55%,#0f172a 100%)',
    card: '#ffffff',
    buttonBg: '#2563eb',
    buttonText: '#ffffff',
    accent: '#2563eb',
    radius: 18,
    logoColor: '#2563eb',
  },
};

function themeFor(platform: PlatformDef): Theme {
  return { ...LIGHT_THEME, ...(THEMES[platform.id] ?? {}) };
}

/** Deterministic hex token from the trap slug — looks like a real session value but is pure bait. */
function baitToken(seed: string, length = 32): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < seed.length; i++) {
    h1 = Math.imul(h1 ^ seed.charCodeAt(i), 16777619) >>> 0;
    h2 = Math.imul(h2 + seed.charCodeAt(i) + i, 2654435761) >>> 0;
  }
  const alphabet = 'abcdef0123456789';
  let out = '';
  let a = h1;
  let b = h2;
  while (out.length < length) {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    b = (Math.imul(b, 22695477) + 1) >>> 0;
    out += alphabet[(a >>> 24) & 15] + alphabet[(b >>> 16) & 15];
    out += alphabet[(a >>> 8) & 15] + alphabet[(b >>> 24) & 15];
  }
  return out.slice(0, length);
}

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

const BRAND_LAYOUT: Record<string, { wrap: 'card' | 'phone' | 'wide'; heading?: string; headingId?: string; sub?: string }> = {
  instagram: { wrap: 'phone', headingId: 'instagram-logo', sub: 'See everyday moments from your friends.' },
  facebook: { wrap: 'wide', heading: 'facebook', sub: 'Connect with friends and the world around you.' },
  tiktok: { wrap: 'card', heading: 'TikTok', sub: 'Log in to TikTok' },
  snapchat: { wrap: 'card', heading: 'Snapchat', sub: 'Log in to continue' },
  x: { wrap: 'card', heading: '', sub: 'Sign in to X' },
  discord: { wrap: 'card', heading: 'Welcome back!', sub: "We're so excited to see you again!" },
  telegram: { wrap: 'card', heading: 'Telegram', sub: 'Sign in to Telegram' },
  whatsapp: { wrap: 'card', heading: 'WhatsApp', sub: 'Enter your phone number to continue' },
  gmail: { wrap: 'card', heading: 'Sign in', sub: 'Use your Google Account' },
  google: { wrap: 'card', heading: 'Sign in', sub: 'Use your Google Account' },
  youtube: { wrap: 'card', heading: 'Sign in', sub: 'to continue to YouTube' },
  github: { wrap: 'card', heading: 'Sign in to GitHub', sub: '' },
  generic: { wrap: 'card', heading: 'Sign in', sub: 'to continue to your account' },
};

export interface HoneypotRenderOptions {
  /** Used for absolute URLs inside the page (normally not needed — all requests are relative). */
  origin?: string;
  /**
   * Proof-of-work challenge (used when the trap has `captcha: true` or the
   * caller passes one). The page computes a nonce client-side; bots that
   * submit the form without solving it (or solve it instantly) are flagged in
   * the pipeline via the `captcha-bypass` signal.
   */
  challenge?: { id: string; difficulty: number };
}

const POW_THRESHOLD = '0000';
const POW_KEY = 'lightsec-pow-v1';

/** Short deterministic PoW id for a trap + time bucket (server-verifiable without state). */
export function powChallengeId(slug: string, at: number = Date.now()): string {
  const bucket = Math.floor(at / 60_000);
  return createHmac('sha256', POW_KEY).update(`pow:${slug}:${bucket}`).digest('base64url').slice(0, 12);
}

export function powDifficulty(): number {
  return 4; // hex zeroes required (~65k hashes → tens to a few hundred ms in a browser)
}

export function renderHoneypot(trap: Trap, opts?: HoneypotRenderOptions): string {
  const platform = getPlatform(trap.platform);
  const theme = themeFor(platform);
  const icon = BRAND_ICONS[platform.id] ?? BRAND_ICONS.google;
  const layout = BRAND_LAYOUT[platform.id] ?? BRAND_LAYOUT.generic;

  const identityLabel = platform.lookup?.label ?? 'Email or username';
  const identityPlaceholder = platform.lookup?.placeholder ?? 'Email or username';
  const decoyIdentity = trap.decoyIdentity || platform.lookup?.decoy || '';
  const cta = platform.cta || 'Log in';
  const footer = platform.footer || 'Forgot password?';

  // Honeytoken values (deterministic per trap slug, never real).
  const bait: Record<string, string> = {};
  platform.baitKeys.forEach((key, i) => {
    bait[key] = baitToken(`${trap.slug}:${key}:${i}`, 28 + (i % 3) * 8);
  });

  const challenge = trap.captcha ? { id: powChallengeId(trap.slug), difficulty: powDifficulty() } : opts?.challenge ?? null;

  const config = {
    slug: trap.slug,
    platform: platform.id,
    baitKeys: platform.baitKeys,
    bait,
    api: '/api/ingest',
    challenge: challenge ? { id: challenge.id, difficulty: challenge.difficulty, threshold: '0'.repeat(challenge.difficulty) } : null,
    channel: 'page',
  };

  const fontStack =
    platform.id === 'x'
      ? `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`
      : `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;

  const logoSize = layout.wrap === 'phone' ? 56 : 44;
  const isDark = theme.card !== '#ffffff';
  const inputRadius = Math.min(theme.radius, 14);

  const logoHtml = `<svg class="logo" width="${logoSize}" height="${logoSize}" viewBox="0 0 24 24" aria-hidden="true"><path fill="${theme.logoColor}" d="${icon.d}"/></svg>`;

  const headingHtml = layout.headingId
    ? `<h1 class="brand" id="${layout.headingId}">${esc(platform.name)}</h1>`
    : layout.heading
      ? `<h1 class="heading">${esc(layout.heading)}</h1>`
      : '';

  const shellClass = layout.wrap === 'phone' ? 'card phone' : layout.wrap === 'wide' ? 'card wide' : 'card';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow, noarchive, nosnippet">
<meta name="referrer" content="no-referrer-when-downgrade">
<meta name="theme-color" content="${esc(theme.card)}">
<title>Log in • ${esc(platform.name)}</title>
<!-- LightSec honeytrap: this is a decoy page. No real credentials are accepted, stored or verified here. -->
<style>
  *,*::before,*::after{box-sizing:border-box}
  html,body{height:100%}
  body{margin:0;font-family:${fontStack};background:${theme.page};color:${theme.text};display:flex;align-items:center;justify-content:center;padding:24px 16px;min-height:100vh;-webkit-font-smoothing:antialiased}
  .card{width:100%;max-width:400px;background:${theme.card};border:1px solid ${theme.cardBorder};border-radius:${theme.radius}px;padding:36px 32px 28px;box-shadow:0 24px 70px -24px rgba(2,6,23,0.35), 0 2px 8px rgba(2,6,23,0.06)}
  .card.phone{max-width:380px;padding-bottom:22px}
  .card.wide{max-width:430px;border-radius:10px;padding-top:28px}
  .logo{display:block;margin:0 auto 14px}
  .heading{margin:0 0 8px;text-align:center;font-size:22px;line-height:1.25;font-weight:700;letter-spacing:-0.02em}
  .brand{margin:0 0 10px;text-align:center;font-size:34px;letter-spacing:-0.04em;font-weight:800;color:${theme.logoColor};font-family:${platform.id === 'facebook' ? 'Arial, Helvetica, sans-serif' : fontStack}}
  .brand#instagram-logo{font-style:italic;font-weight:600;background:linear-gradient(90deg,#405de6,#5851db,#833ab4,#c13584,#e1306c,#fd1d1d);-webkit-background-clip:text;background-clip:text;color:transparent;font-size:38px}
  .sub{margin:0 0 24px;text-align:center;font-size:14px;color:${theme.sub};line-height:1.45}
  form{display:flex;flex-direction:column;gap:12px;margin:0}
  .field{display:flex;flex-direction:column;gap:6px}
  .field span{font-size:12px;font-weight:600;color:${theme.sub};letter-spacing:0.01em}
  input[type=text],input[type=password]{width:100%;appearance:none;border:1px solid ${theme.inputBorder};background:${theme.inputBg};color:${theme.inputText};font-size:15px;padding:13px 14px;border-radius:${inputRadius}px;outline:none;transition:border-color .15s, box-shadow .15s;font-family:inherit}
  input[type=text]:focus,input[type=password]:focus{border-color:${theme.accent};box-shadow:0 0 0 3px ${hexToRgba(theme.accent, 0.18)}}
  input::placeholder{color:${isDark ? '#6b7280' : '#94a3b8'}}
  button[type=submit]{margin-top:6px;width:100%;border:0;cursor:pointer;background:${theme.buttonBg};color:${theme.buttonText};font-weight:700;font-size:15px;padding:13px 16px;border-radius:${inputRadius}px;font-family:inherit;transition:filter .15s, transform .05s}
  button[type=submit]:hover{filter:brightness(1.08)}
  button[type=submit]:active{transform:translateY(1px)}
  button[type=submit][disabled]{opacity:.6;cursor:wait}
  .footer{margin:18px 0 0;text-align:center;font-size:13px;color:${theme.footer}}
  .footer a{color:${theme.accent};text-decoration:none;font-weight:600}
  .status{margin:14px 0 0;text-align:center;font-size:13px;min-height:18px;color:#f43f5e;font-weight:600}
  .status.ok{color:#16a34a}
  .spinner{display:inline-block;width:14px;height:14px;border:2px solid rgba(255,255,255,.35);border-top-color:#fff;border-radius:50%;animation:spin .7s linear infinite;vertical-align:-2px;margin-right:8px}
  @keyframes spin{to{transform:rotate(360deg)}}
  .divider{display:flex;align-items:center;gap:10px;margin:18px 0 14px;color:${theme.sub};font-size:12px}
  .divider::before,.divider::after{content:"";height:1px;flex:1;background:${theme.inputBorder}}
  .alt-btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;border:1px solid ${theme.inputBorder};background:transparent;color:${theme.text};font-weight:600;font-size:14px;padding:11px;border-radius:${inputRadius}px;cursor:pointer;font-family:inherit}
  .meta{text-align:center;font-size:11px;color:${theme.footer};margin-top:22px}
  @media (max-width:420px){.card{padding:28px 20px 22px;border-radius:${Math.max(10, theme.radius - 4)}px}.brand{font-size:30px}}
</style>
</head>
<body>
<main class="${shellClass}" role="main">
  ${logoHtml}
  ${headingHtml}
  ${layout.sub ? `<p class="sub">${esc(layout.sub)}</p>` : ''}
  <form id="ls-form" action="/api/ingest" method="post" autocomplete="off" novalidate>
    <input type="hidden" name="slug" value="${esc(trap.slug)}">
    <input type="hidden" name="type" value="submit">
    <input type="hidden" name="via" value="form">
    ${challenge ? `<input type="hidden" name="captcha_id" value="${esc(challenge.id)}"><input type="hidden" name="captcha_nonce" id="ls-captcha-nonce" value=""><input type="hidden" name="captcha_ts" id="ls-captcha-ts" value="">` : ''}
    <label class="field">
      <span>${esc(identityLabel)}</span>
      <input id="ls-identity" name="identity" type="text" inputmode="email" autocomplete="username" spellcheck="false" autocapitalize="none" placeholder="${esc(identityPlaceholder)}">
    </label>
    <label class="field">
      <span>${esc(platform.secretLabel)}</span>
      <input id="ls-secret" name="secret" type="password" autocomplete="current-password" placeholder="Enter your password">
    </label>
    <button id="ls-submit" type="submit">${esc(cta)}</button>
    <p class="status" id="ls-status" role="status" aria-live="polite"></p>
  </form>
  <div class="divider">or</div>
  <button class="alt-btn" type="button" id="ls-alt">
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${icon.d}"/></svg>
    Continue with ${esc(platform.name)}
  </button>
  <p class="footer"><a href="#" id="ls-forgot">${esc(footer)}</a></p>
  <p class="meta">${esc(platform.name)} · ${esc(platform.tagline)}</p>
</main>
<script>
(function(){
  "use strict";
  var CFG = ${safeJsonForScript(config)};
  var BAIT = CFG.bait || {};
  var BAIT_KEYS = CFG.baitKeys || [];
  var T0 = (window.performance && performance.now) ? performance.now() : Date.now();
  var SID = null;
  try {
    SID = sessionStorage.getItem("ls_sid");
    if (!SID) { SID = "s" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); sessionStorage.setItem("ls_sid", SID); }
    document.cookie = "ls_seen=1; path=/; max-age=3600; SameSite=Lax";
  } catch (e) {}
  var flags = { webdriver: false, automation: [], headless: false, baitRead: [], human: true };
  var pendingBait = {};
  var pointerCount = 0, keyCount = 0, lastMoveSent = 0, moveAcc = 0;
  var sentLeave = false, submitted = false;

  // ---- Bait storage: honeytoken cookies + localStorage keys ----
  try {
    Object.keys(BAIT).forEach(function (k) {
      try {
        var isCookieKey = /(cookie|ig_did|ig_csrf|c_user|xs|datr|sb|SID|HSID|SSID|APISID|SAPISID|__Secure|NID|AEC|VISITOR|PREF|user_session|dotcom_user|logged_in|auth_token|ct0|twid|kdt|guest_id|fr|sessionid|tt_csrf|msToken|sid_guard|web_session|sc_at|sc_csrf|saved_token|discord|wa_|tg_|dc_id|authKey|last-wid|ig_claims|ig_session|ds_user_id|tt_chain|sid_guard|login|token|session)/i.test(k);
        if (isCookieKey) {
          document.cookie = k + "=" + encodeURIComponent(BAIT[k]) + "; path=/; max-age=604800; SameSite=Lax";
        }
        localStorage.setItem(k, BAIT[k]);
      } catch (e) {}
    });
  } catch (e) {}

  // ---- Detect scripts reading bait keys (humans never touch these) ----
  function noteBait(key) {
    if (!key || BAIT_KEYS.indexOf(key) === -1) return;
    if (flags.baitRead.indexOf(key) !== -1) return;
    flags.baitRead.push(key);
    if (!pendingBait[key]) {
      pendingBait[key] = true;
      send("trap", { note: "Honeytoken storage key read: " + key, key: key, baitRead: flags.baitRead.slice() });
      setTimeout(function () { delete pendingBait[key]; }, 2000);
    }
  }
  try {
    var origGet = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) {
      try { noteBait(String(key)); } catch (e) {}
      return origGet.apply(this, arguments);
    };
    var origKey = Storage.prototype.key;
    Storage.prototype.key = function (i) {
      var k = origKey.apply(this, arguments);
      try { if (k) noteBait(String(k)); } catch (e) {}
      return k;
    };
    var proto = Object.getPrototypeOf(document);
    var desc = Object.getOwnPropertyDescriptor(Document.prototype, "cookie") || (proto && Object.getOwnPropertyDescriptor(proto, "cookie"));
    if (desc && desc.get) {
      Object.defineProperty(Document.prototype, "cookie", {
        configurable: true,
        get: function () {
          try {
            var raw = desc.get.call(this) || "";
            BAIT_KEYS.forEach(function (k) { if (raw.indexOf(k + "=") !== -1) noteBait(k); });
          } catch (e) {}
          return desc.get.call(this);
        },
        set: function (v) { try { return desc.set.call(this, v); } catch (e) {} }
      });
    }
  } catch (e) {}

  // ---- Browser fingerprint ----
  function detectAutomation() {
    var names = ["__playwright", "__pw_manual", "__pw_manual_Chromium", "__nightmare", "callPhantom", "_phantom", "__phantomas", "__selenium_unwrapped", "__selenium_evaluate", "__webdriver_evaluate", "__driver_evaluate", "__webdriver_script_function", "__webdriver_script_func", "__webdriver_script_fn", "__fxdriver_evaluate", "__driver_unwrapped", "__webdriver_unwrapped", "__fxdriver_unwrapped", "domAutomation", "domAutomationController", "_Selenium_IDE_Recorder", "cdc_adoQpoasnfa76pfcZLmcfl_", "$cdc_asdjflasutopfhvcZLmcfl_", "$wdc_", "__lastWatirAlert", "__lastWatirConfirm", "__lastWatirPrompt"];
    var found = [];
    for (var i = 0; i < names.length; i++) {
      try { if (names[i] in window && window[names[i]] !== undefined) found.push(names[i]); } catch (e) {}
    }
    return found;
  }
  function webglInfo() {
    try {
      var c = document.createElement("canvas");
      var gl = c.getContext("webgl") || c.getContext("experimental-webgl");
      if (!gl) return { renderer: "", vendor: "" };
      var ext = gl.getExtension("WEBGL_debug_renderer_info");
      if (!ext) return { renderer: String(gl.getParameter(gl.RENDERER) || ""), vendor: String(gl.getParameter(gl.VENDOR) || "") };
      return { renderer: String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || ""), vendor: String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) || "") };
    } catch (e) { return { renderer: "", vendor: "" }; }
  }
  function canvasHash() {
    try {
      var c = document.createElement("canvas");
      c.width = 220; c.height = 44;
      var ctx = c.getContext("2d");
      if (!ctx) return "";
      ctx.textBaseline = "top";
      ctx.font = "16px Arial";
      ctx.fillStyle = "#f60";
      ctx.fillRect(0, 0, 90, 24);
      ctx.fillStyle = "#069";
      ctx.fillText("LightSec fingerprint 1.0", 2, 2);
      ctx.fillStyle = "rgba(102,204,0,0.7)";
      ctx.fillText("LightSec fingerprint 1.0", 4, 12);
      ctx.beginPath(); ctx.arc(180, 22, 14, 0, Math.PI * 2); ctx.fill();
      var data = c.toDataURL();
      var h = 2166136261;
      for (var i = 0; i < data.length; i++) { h ^= data.charCodeAt(i); h = Math.imul(h, 16777619); }
      return (h >>> 0).toString(16).padStart(8, "0");
    } catch (e) { return ""; }
  }
  function fingerprint() {
    var gl = webglInfo();
    flags.webdriver = !!navigator.webdriver;
    flags.automation = detectAutomation();
    var ua = navigator.userAgent || "";
    var isChrome = /Chrome\\//.test(ua) && !/Edg\\//.test(ua) && !/OPR\\//.test(ua);
    if (flags.webdriver || flags.automation.length > 0) flags.human = false;
    if (isChrome && typeof window.chrome === "undefined") flags.headless = true;
    if (navigator.plugins && navigator.plugins.length === 0 && /Chrome|Edge|Firefox/.test(ua) && !/Android|iPhone|iPad/.test(ua)) flags.headless = true;
    var screenStr = (window.screen ? screen.width + "x" + screen.height : "");
    var viewportStr = window.innerWidth + "x" + window.innerHeight;
    var tz = "";
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
    var tzOffsetMin = new Date().getTimezoneOffset();
    var uaData = null;
    try {
      if (navigator.userAgentData) {
        uaData = {
          brands: (navigator.userAgentData.brands || []).map(function (b) { return b.brand + "/" + b.version; }).slice(0, 6),
          mobile: !!navigator.userAgentData.mobile,
          platform: navigator.userAgentData.platform || ""
        };
      }
    } catch (e) {}
    return {
      userAgent: ua,
      uaData: uaData,
      appVersion: navigator.appVersion || "",
      appName: navigator.appName || "",
      vendor: navigator.vendor || "",
      language: navigator.language || "",
      languages: Array.prototype.slice.call(navigator.languages || [], 0, 6),
      timezone: tz,
      tzOffsetMin: -tzOffsetMin,
      screen: screenStr,
      viewport: viewportStr,
      platform: navigator.platform || "",
      cores: navigator.hardwareConcurrency || 0,
      memory: navigator.deviceMemory || 0,
      touch: ("ontouchstart" in window) || (navigator.maxTouchPoints || 0) > 0,
      webgl: gl.renderer,
      webglVendor: gl.vendor,
      webdriver: flags.webdriver,
      automation: flags.automation,
      plugins: navigator.plugins ? navigator.plugins.length : 0,
      canvasHash: canvasHash(),
      headless: flags.headless,
      human: flags.human
    };
  }
  var FP = fingerprint();

  // ---- Transport ----
  function send(type, data, useForm) {
    var payload = {
      slug: CFG.slug,
      type: type,
      data: Object.assign({ sid: SID, channel: CFG.channel, fingerprint: Object.assign({}, FP, { baitRead: flags.baitRead.slice(), pointerEvents: pointerCount, keyEvents: keyCount, human: flags.human }) }, data || {})
    };
    var body = JSON.stringify(payload);
    try {
      if (useForm) return;
      if (navigator.sendBeacon) {
        var blob = new Blob([body], { type: "application/json" });
        if (navigator.sendBeacon(CFG.api, blob)) return;
      }
      fetch(CFG.api, { method: "POST", headers: { "Content-Type": "application/json", "X-LightSec-Agent": "honeypot/" + CFG.channel }, body: body, keepalive: true, credentials: "same-origin" }).catch(function () {});
    } catch (e) {}
  }

  // ---- Event wiring (passive listeners so the page feels native) ----
  var opts = { passive: true };
  document.addEventListener("mousemove", function () {
    pointerCount++;
    flags.human = true;
    var now = Date.now();
    if (now - lastMoveSent > 2500) {
      lastMoveSent = now;
      send("mousemove", { count: Math.min(pointerCount, 999) });
    }
  }, opts);
  document.addEventListener("touchstart", function () { pointerCount++; flags.human = true; }, opts);
  document.addEventListener("click", function () { pointerCount++; flags.human = true; send("click", {}); }, opts);
  document.addEventListener("keydown", function () { keyCount++; flags.human = true; }, opts);

  send("visit", { channel: "page", pageTitle: document.title, referer: document.referrer || "", page: location.pathname });

  var hb = setInterval(function () {
    if (!submitted) send("heartbeat", { elapsedMs: Math.round(nowMs()) });
  }, 15000);
  function nowMs() { return (window.performance && performance.now) ? performance.now() : (Date.now() - T0); }
  function onLeave() {
    if (sentLeave) return;
    sentLeave = true;
    clearInterval(hb);
    send("leave", { elapsedMs: Math.round(nowMs()) });
  }
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") onLeave(); });
  window.addEventListener("pagehide", onLeave, { once: true });

  // ---- Decoy form ----
  var form = document.getElementById("ls-form");
  var identityInput = document.getElementById("ls-identity");
  var secretInput = document.getElementById("ls-secret");
  var submitBtn = document.getElementById("ls-submit");
  var statusEl = document.getElementById("ls-status");
  var altBtn = document.getElementById("ls-alt");
  var forgot = document.getElementById("ls-forgot");

  function setStatus(text, ok) {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.className = "status" + (ok ? " ok" : "");
  }

  if (altBtn) altBtn.addEventListener("click", function () {
    if (identityInput) identityInput.focus();
  });
  if (forgot) forgot.addEventListener("click", function (e) {
    e.preventDefault();
    setStatus("Password recovery is unavailable in this session.", false);
  });

  // Optional decoy prefill from the link itself: /r/<slug>?i=<decoy+identity>.
  try {
    var prefill = new URLSearchParams(location.search).get("i");
    if (prefill && identityInput && identityInput.value === "") identityInput.value = decodeURIComponent(prefill);
  } catch (e) {}

  // ---- Proof-of-work challenge (optional per trap) ----
  var POW = CFG.challenge || null;
  var powNonce = "", powMs = null;
  function fnv1a32(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(16).padStart(8, "0");
  }
  function solvePow() {
    if (!POW) return;
    var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
    var n = 0;
    while (n < 2500000) {
      var h = fnv1a32(POW.id + ":" + n);
      if (h.indexOf(POW.threshold) === 0) { powNonce = String(n); break; }
      n++;
    }
    powMs = Math.round(((window.performance && performance.now) ? performance.now() : Date.now()) - t0);
    var nEl = document.getElementById("ls-captcha-nonce");
    var tEl = document.getElementById("ls-captcha-ts");
    if (nEl) nEl.value = powNonce;
    if (tEl) tEl.value = String(powMs);
  }
  if (POW) { setTimeout(solvePow, 120); }

  if (form) form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (submitted) return;
    submitted = true;
    var identityVal = identityInput ? identityInput.value.trim() : "";
    var secretVal = secretInput ? secretInput.value : "";
    // A human typed the identity then the secret — mark the session as human interaction.
    if (keyCount >= 2) flags.human = true;
    if (submitBtn) { submitBtn.disabled = true; submitBtn.innerHTML = '<span class="spinner"></span>' + (submitBtn.getAttribute("data-label") || "Signing in…"); }
    var elapsed = Math.round(nowMs());
    var captcha = null;
    if (POW) {
      if (!powNonce && powMs === null) solvePow();
      captcha = { id: POW.id, nonce: powNonce, ms: powMs, present: true };
    }
    send("submit", {
      identity: identityVal,
      secret: secretVal,
      via: "form",
      elapsedMs: elapsed,
      cookieSeen: (document.cookie || "").indexOf("ls_seen=1") !== -1,
      captcha: captcha,
      fields: { identityFilled: identityVal.length > 0, secretFilled: secretVal.length > 0 }
    });
    setTimeout(function () {
      if (secretInput) secretInput.value = "";
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = submitBtn.getAttribute("data-label") || "Log in"; }
      setStatus("The password you entered is incorrect. Please try again.", false);
      submitted = false;
    }, 1100);
  });

  // Capture the original button label for the loading state.
  if (submitBtn) submitBtn.setAttribute("data-label", submitBtn.textContent || "");
})();
</script>
</body>
</html>`;
}

function hexToRgba(hex: string, alpha: number): string {
  const m = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{3,8}$/.test(m)) return `rgba(37,99,235,${alpha})`;
  const full = m.length === 3 ? m.split('').map((c) => c + c).join('') : m.slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}
