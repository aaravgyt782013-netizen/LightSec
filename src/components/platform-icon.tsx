import { BRAND_ICONS } from '@/lib/brandIcons';
import { getPlatform } from '@/lib/platforms';
import type { Dossier, PlatformId } from '@/lib/types';

export function PlatformIcon({ platform, size = 20, className }: { platform: PlatformId | string; size?: number; className?: string }) {
  const p = getPlatform(platform);
  const icon = BRAND_ICONS[p.id] ?? BRAND_ICONS.google;
  const light = ['tiktok', 'x', 'github', 'facebook', 'gmail', 'youtube'].includes(p.id);
  const bg = p.id === 'snapchat' ? '#fffc00' : p.id === 'tiktok' ? '#000000' : p.id === 'x' ? '#000000' : p.id === 'github' ? '#161b22' : p.brand;
  const fg = p.id === 'tiktok' ? '#ffffff' : p.id === 'x' ? '#ffffff' : p.id === 'github' ? '#ffffff' : p.id === 'facebook' ? '#ffffff' : p.id === 'gmail' ? '#ea4335' : p.id === 'youtube' ? '#ffffff' : p.id === 'google' ? '#4285f4' : p.id === 'snapchat' ? '#111827' : '#ffffff';
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-xl ${className ?? ''}`}
      style={{ width: size, height: size, background: p.id === 'gmail' ? '#ffffff' : bg, border: light ? '1px solid rgba(255,255,255,0.14)' : '1px solid rgba(255,255,255,0.06)' }}
      aria-label={p.name}
      title={p.name}
    >
      <svg width={size * 0.58} height={size * 0.58} viewBox="0 0 24 24" aria-hidden="true">
        <path fill={fg} d={icon.d} />
      </svg>
    </span>
  );
}

export function RiskDot({ level }: { level: Dossier['riskLevel'] }) {
  const color = level === 'critical' ? '#f43f5e' : level === 'high' ? '#fb923c' : level === 'medium' ? '#fbbf24' : '#34d399';
  return <span className="inline-block h-2 w-2 rounded-full" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />;
}
