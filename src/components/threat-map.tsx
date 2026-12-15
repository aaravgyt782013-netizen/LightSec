'use client';

import { geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo';
import { useEffect, useMemo, useRef, useState } from 'react';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import countries110m from 'world-atlas/countries-110m.json';
import { flagEmoji } from '@/lib/utils';
import type { Dossier } from '@/lib/types';

export interface MapPoint {
  id: string;
  lat: number;
  lon: number;
  riskLevel: Dossier['riskLevel'];
  riskScore: number;
  city?: string;
  country?: string;
  countryCode?: string;
  ip: string;
  label?: string;
  simulated?: boolean;
  isNew?: boolean;
}

const W = 960;
const H = 480;

const LEVEL_COLOR: Record<Dossier['riskLevel'], string> = {
  low: '#34d399',
  medium: '#fbbf24',
  high: '#fb923c',
  critical: '#f43f5e',
};

export function ThreatMap({
  points,
  selectedId,
  onSelect,
  className,
  showLabels = true,
}: {
  points: MapPoint[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  className?: string;
  showLabels?: boolean;
}) {
  const [hovered, setHovered] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; point: MapPoint } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const topology = countries110m as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  const { landPath, bordersPath, graticulePath, projection } = useMemo(() => {
    const fc = feature(topology, topology.objects.countries);
    const proj = geoNaturalEarth1().fitExtent(
      [
        [4, 8],
        [W - 4, H - 8],
      ],
      { type: 'Sphere' } as never,
    );
    const path = geoPath(proj);
    return {
      landPath: path(fc) ?? '',
      bordersPath: path(fc) ?? '',
      graticulePath: path(geoGraticule10()) ?? '',
      projection: proj,
    };
  }, [topology]);

  const countryOutline = useMemo(() => {
    // Individual country shapes are expensive; a single merged land path + border stroke is enough visually.
    return landPath;
  }, [landPath]);

  useEffect(() => {
    if (!tooltip) return;
    const onMove = () => setTooltip(null);
    window.addEventListener('scroll', onMove, true);
    return () => window.removeEventListener('scroll', onMove, true);
  }, [tooltip]);

  function project(lat: number, lon: number): [number, number] | null {
    const p = projection([lon, lat]);
    return p ? [p[0], p[1]] : null;
  }

  function handleEnter(e: React.MouseEvent, point: MapPoint) {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    setHovered(point.id);
    setTooltip({ x: e.clientX - rect.left, y: e.clientY - rect.top, point });
  }

  function handleMove(e: React.MouseEvent, point: MapPoint) {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    setTooltip({ x: e.clientX - rect.left, y: e.clientY - rect.top, point });
  }

  // Group coincident points so multiple attackers from one city render cleanly.
  const grouped = useMemo(() => {
    const map = new Map<string, { lat: number; lon: number; items: MapPoint[] }>();
    for (const p of points) {
      if (typeof p.lat !== 'number' || typeof p.lon !== 'number' || Number.isNaN(p.lat) || Number.isNaN(p.lon)) continue;
      const key = `${p.lat.toFixed(1)},${p.lon.toFixed(1)}`;
      const existing = map.get(key);
      if (existing) existing.items.push(p);
      else map.set(key, { lat: p.lat, lon: p.lon, items: [p] });
    }
    return [...map.values()];
  }, [points]);

  return (
    <div ref={wrapRef} className={`relative w-full select-none ${className ?? ''}`}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label="Global threat map">
        <defs>
          <radialGradient id="tm-ocean" cx="50%" cy="42%" r="70%">
            <stop offset="0%" stopColor="#0d1628" />
            <stop offset="100%" stopColor="#070b13" />
          </radialGradient>
          <radialGradient id="tm-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#3dd6f5" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#3dd6f5" stopOpacity="0" />
          </radialGradient>
          <filter id="tm-blur" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
          <pattern id="tm-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M24 0H0V24" fill="none" stroke="rgba(125,138,163,0.08)" strokeWidth="1" />
          </pattern>
        </defs>

        <rect width={W} height={H} fill="url(#tm-ocean)" />
        <rect width={W} height={H} fill="url(#tm-grid)" />
        <ellipse cx={W / 2} cy={H / 2} rx={W * 0.46} ry={H * 0.46} fill="url(#tm-glow)" />

        {/* Graticule */}
        <path d={graticulePath} fill="none" stroke="rgba(61,214,245,0.10)" strokeWidth="0.6" />

        {/* Land */}
        <path d={countryOutline} fill="#101a2e" stroke="rgba(61,214,245,0.28)" strokeWidth="0.55" strokeLinejoin="round" />
        <path d={bordersPath} fill="none" stroke="rgba(61,214,245,0.10)" strokeWidth="0.4" />

        {/* Equator accent */}
        <line x1="0" y1={H / 2} x2={W} y2={H / 2} stroke="rgba(61,214,245,0.16)" strokeDasharray="4 6" strokeWidth="0.8" />

        {/* Scan sweep */}
        <g opacity="0.5">
          <rect x="0" y="0" width={W} height="26" fill="url(#tm-glow)" className="animate-scan" style={{ transformBox: 'fill-box', transformOrigin: 'top' }} />
        </g>

        {/* Attackers */}
        {grouped.map((group) => {
          const pos = project(group.lat, group.lon);
          if (!pos) return null;
          const top = [...group.items].sort((a, b) => b.riskScore - a.riskScore)[0];
          const color = LEVEL_COLOR[top.riskLevel] ?? LEVEL_COLOR.low;
          const isSelected = group.items.some((i) => i.id === selectedId);
          const isHovered = group.items.some((i) => i.id === hovered);
          const count = group.items.length;
          const [x, y] = pos;

          return (
            <g key={`${group.lat}-${group.lon}`}>
              {/* Pulse ring */}
              <circle cx={x} cy={y} r={7} fill="none" stroke={color} strokeWidth="1.4" opacity="0.8">
                <animate attributeName="r" values="6;22" dur="2.4s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.85;0" dur="2.4s" repeatCount="indefinite" />
              </circle>
              <circle cx={x} cy={y} r={5} fill={color} opacity="0.35" filter="url(#tm-blur)" />
              <circle
                cx={x}
                cy={y}
                r={isSelected || isHovered ? 7.5 : 5}
                fill={color}
                stroke="#05070c"
                strokeWidth="1.6"
                style={{ cursor: onSelect ? 'pointer' : 'default', filter: `drop-shadow(0 0 6px ${color})`, transition: 'r 0.15s ease' }}
                onMouseEnter={(e) => handleEnter(e, top)}
                onMouseMove={(e) => handleMove(e, top)}
                onMouseLeave={() => {
                  setHovered(null);
                  setTooltip(null);
                }}
                onClick={() => onSelect?.(top.id)}
              />
              {count > 1 && (
                <g transform={`translate(${x + 9}, ${y - 9})`}>
                  <rect x="-8" y="-8" width="16" height="15" rx="5" fill="#0b0f19" stroke={color} strokeWidth="1" />
                  <text x="0" y="3.2" textAnchor="middle" fontSize="9" fontFamily="monospace" fill={color} fontWeight="700">
                    {count}
                  </text>
                </g>
              )}
              {showLabels && (isSelected || isHovered) && (
                <text x={x + 12} y={y + 4} fontSize="11" fontFamily="monospace" fill="#e6edf7" style={{ paintOrder: 'stroke', stroke: '#05070c', strokeWidth: 3 }}>
                  {top.city ? `${top.city}${top.countryCode ? `, ${top.countryCode}` : ''}` : top.ip}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Tooltip */}
      {tooltip && (
        <div
          className="pointer-events-none absolute z-20 w-56 rounded-xl border border-ink-600 bg-ink-900/95 p-3 shadow-2xl backdrop-blur"
          style={{
            left: Math.min(Math.max(tooltip.x - 112, 8), (wrapRef.current?.clientWidth ?? 600) - 232),
            top: tooltip.y > 150 ? tooltip.y - 132 : tooltip.y + 18,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs text-mist-100">{tooltip.point.ip}</span>
            <span className="font-mono text-[11px] font-bold" style={{ color: LEVEL_COLOR[tooltip.point.riskLevel] }}>
              {tooltip.point.riskScore}/100
            </span>
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-mist-300">
            <span>{flagEmoji(tooltip.point.countryCode)}</span>
            <span>{[tooltip.point.city, tooltip.point.country].filter(Boolean).join(', ') || 'Unknown location'}</span>
          </div>
          {tooltip.point.label && <div className="mt-1.5 text-[11px] text-mist-400">Trap: {tooltip.point.label}</div>}
          <div className="mt-2 font-mono text-[10px] uppercase tracking-wider" style={{ color: LEVEL_COLOR[tooltip.point.riskLevel] }}>
            {tooltip.point.riskLevel} risk · click to open dossier
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="pointer-events-none absolute left-3 bottom-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-ink-700/70 bg-ink-950/70 px-2.5 py-1.5 backdrop-blur">
        {(['critical', 'high', 'medium', 'low'] as const).map((lvl) => (
          <span key={lvl} className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-mist-400">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: LEVEL_COLOR[lvl] }} />
            {lvl}
          </span>
        ))}
      </div>
    </div>
  );
}

export function mapPointsFromDossiers(dossiers: Dossier[]): MapPoint[] {
  return dossiers
    .filter((d) => typeof d.geo.lat === 'number' && typeof d.geo.lon === 'number')
    .map((d) => ({
      id: d.id,
      lat: d.geo.lat as number,
      lon: d.geo.lon as number,
      riskLevel: d.riskLevel,
      riskScore: d.riskScore,
      city: d.geo.city,
      country: d.geo.country,
      countryCode: d.geo.countryCode,
      ip: d.ip,
      label: d.trapLabel ?? d.trapSlug ?? undefined,
      simulated: d.meta?.simulated === true,
    }));
}
