import type { GeoInfo } from './types';
import { isPrivateIp, normalizeIp } from './utils';

const HOSTING_RE =
  /(amazon|aws|google cloud|gcp|microsoft azure|azure|digitalocean|ovh|hetzner|linode|akamai|oracle cloud|vultr|contabo|alibaba|tencent|scaleway|leaseweb|choopa|m247|datacamp|cdn77|cloudflare|fastly|packet|equinix|softlayer|ibm cloud|hostinger|namecheap|godaddy|rackspace|upcloud|fly\.io|render|heroku|netlify|vercel|orionvm|hostwinds|colocrossing|psychz|quadranet|kimsufi|so you start|server|hosting|data ?center|datacenter|cloud|vps|colocation)/i;

const PROXY_RE = /(proxy|vpn|tor exit|mullvad|nordvpn|expressvpn|surfshark|private internet access|proton ?vpn|ipvanish|hide\.me|windscribe)/i;

interface GeoCacheEntry {
  geo: GeoInfo;
  expires: number;
}

const globalKey = '__lightsec_geo_cache__';
const g = globalThis as unknown as Record<string, Map<string, GeoCacheEntry> | undefined>;

function cache(): Map<string, GeoCacheEntry> {
  if (!g[globalKey]) g[globalKey] = new Map();
  return g[globalKey]!;
}

function put(ip: string, geo: GeoInfo, ttlMs: number) {
  const c = cache();
  if (c.size > 500) {
    const oldest = c.keys().next().value;
    if (oldest) c.delete(oldest);
  }
  c.set(ip, { geo, expires: Date.now() + ttlMs });
}

interface IpWhoResponse {
  success?: boolean;
  country?: string;
  country_code?: string;
  region?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  isp?: string;
  org?: string;
  connection?: { asn?: number; org?: string; isp?: string; domain?: string };
  timezone?: { id?: string; utc?: string };
}

function offsetMinutesFromUtc(utc: string | undefined): number | undefined {
  if (!utc) return undefined;
  const m = utc.match(/^([+-])(\d{2}):?(\d{2})$/);
  if (!m) return undefined;
  const sign = m[1] === '-' ? -1 : 1;
  return sign * (Number(m[2]) * 60 + Number(m[3]));
}

function emptyGeo(ip: string): GeoInfo {
  return { ip, source: 'unknown' };
}

/** Fallback: Vercel injects geo headers on every request in production. */
function geoFromHeaders(ip: string, headers: Headers): GeoInfo | null {
  const country = headers.get('x-vercel-ip-country') || undefined;
  const region = headers.get('x-vercel-ip-country-region') || undefined;
  const cityRaw = headers.get('x-vercel-ip-city');
  const lat = headers.get('x-vercel-ip-latitude');
  const lon = headers.get('x-vercel-ip-longitude');
  const tz = headers.get('x-vercel-ip-timezone') || undefined;
  if (!country && !cityRaw) return null;
  return {
    ip,
    country: country || undefined,
    countryCode: country || undefined,
    region,
    city: cityRaw ? safeDecode(cityRaw) : undefined,
    lat: lat ? Number(lat) : undefined,
    lon: lon ? Number(lon) : undefined,
    timezone: tz,
    source: 'headers',
  };
}

function safeDecode(v: string): string {
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

export async function lookupGeo(ipRaw: string, headers?: Headers): Promise<GeoInfo> {
  const ip = normalizeIp(ipRaw);
  const cached = cache().get(ip);
  if (cached && cached.expires > Date.now()) return cached.geo;

  if (isPrivateIp(ip)) {
    const geo: GeoInfo = {
      ip,
      country: 'Local network',
      countryCode: '',
      city: 'Development host',
      isp: 'Private / loopback address',
      source: 'provider',
    };
    put(ip, geo, 60 * 60 * 1000);
    return geo;
  }

  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: AbortSignal.timeout(2500),
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as IpWhoResponse;
      if (data && data.success !== false) {
        const org = data.connection?.org || data.org || data.isp || '';
        const isp = data.connection?.isp || data.isp || org;
        const combined = `${org} ${isp}`;
        const geo: GeoInfo = {
          ip,
          country: data.country,
          countryCode: data.country_code,
          region: data.region,
          city: data.city,
          lat: data.latitude,
          lon: data.longitude,
          isp,
          org,
          asn: data.connection?.asn ? `AS${data.connection.asn}` : undefined,
          timezone: data.timezone?.id,
          hosting: HOSTING_RE.test(combined) || undefined,
          proxy: PROXY_RE.test(combined) || undefined,
          source: 'provider',
        };
        // Keep offset for timezone mismatch detection.
        (geo as GeoInfo & { utcOffset?: number }).utcOffset = offsetMinutesFromUtc(data.timezone?.utc);
        put(ip, geo, 6 * 60 * 60 * 1000);
        return geo;
      }
    }
  } catch {
    // fall through to header-based geo
  }

  if (headers) {
    const fromHeaders = geoFromHeaders(ip, headers);
    if (fromHeaders) {
      put(ip, fromHeaders, 15 * 60 * 1000);
      return fromHeaders;
    }
  }

  const unknown = emptyGeo(ip);
  put(ip, unknown, 5 * 1000);
  return unknown;
}

export function requestIp(headers: Headers): string {
  const candidates = [
    headers.get('x-real-ip'),
    headers.get('x-vercel-forwarded-for'),
    headers.get('cf-connecting-ip'),
    headers.get('x-forwarded-for'),
  ];
  for (const c of candidates) {
    if (c && c.trim()) return normalizeIp(c);
  }
  return '0.0.0.0';
}

export function isHostingOrg(geo: GeoInfo): boolean {
  if (geo.hosting) return true;
  const combined = `${geo.org ?? ''} ${geo.isp ?? ''}`;
  return HOSTING_RE.test(combined);
}

export function isProxyOrg(geo: GeoInfo): boolean {
  if (geo.proxy) return true;
  return PROXY_RE.test(`${geo.org ?? ''} ${geo.isp ?? ''}`);
}
