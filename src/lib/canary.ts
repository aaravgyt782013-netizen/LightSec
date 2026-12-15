/**
 * Canary tokens.
 *
 * A canary is a unique URL that no legitimate visitor ever opens: it is hidden
 * on the public site (invisible link, HTML comment, /robots.txt, a response
 * header) and is never linked from anywhere visible. Bots that scrape pages,
 * read robots.txt looking for "hidden" areas, or walk every href they find will
 * request it — and the moment they do, LightSec files a dossier on them.
 *
 * Canaries are plain traps, so they reuse the whole ingest pipeline: fingerprint,
 * geo, risk score, alerts, dossier detail.
 */

export interface CanaryDef {
  /** Short id stored in the URL: /c/<key> */
  key: string;
  /** Human label used as the trap label on the dossier. */
  label: string;
  /** Where the token was planted — shown to the owner in the dashboard. */
  placement: string;
  /** The token value that appears in URLs / HTML. */
  token: string;
}

/** Deterministic token build so every serverless instance agrees on the same URLs. */
function tokenFor(key: string): string {
  return `cnry_${key}_9f3a7c2e41b6`;
}

export const CANARIES: CanaryDef[] = [
  { key: 'robots', label: 'Canary · robots.txt', placement: '/robots.txt Disallow entries', token: tokenFor('robots') },
  { key: 'spider', label: 'Canary · invisible page link', placement: 'Hidden 1px link on the public landing page', token: tokenFor('spider') },
  { key: 'header', label: 'Canary · HTML comment', placement: 'HTML comment in the landing page source', token: tokenFor('header') },
  { key: 'api', label: 'Canary · API bait', placement: 'X-LightSec-Canary header on /r/* pages + /api/canary', token: tokenFor('api') },
];

export const CANARY_SLUGS: Record<string, CanaryDef> = Object.fromEntries(CANARIES.map((c) => [c.token, c]));
export const CANARY_IDS: Record<string, CanaryDef> = Object.fromEntries(CANARIES.map((c) => [c.key, c]));
