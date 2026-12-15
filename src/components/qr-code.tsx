'use client';

import { useMemo } from 'react';
import qrcode from 'qrcode-generator';

/**
 * Renders a QR code as an inline SVG (no canvas, no external image request).
 * Used to hand the trap link to a phone in one scan.
 */
export function QrCode({
  value,
  size = 168,
  className,
  quiet = 2,
}: {
  value: string;
  size?: number;
  className?: string;
  quiet?: number;
}) {
  const { count, cells } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    const rects: Array<[number, number]> = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) rects.push([c, r]);
      }
    }
    return { count: n, cells: rects };
  }, [value]);

  const total = count + quiet * 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${total} ${total}`}
      className={className}
      role="img"
      aria-label="QR code for the trap link"
      shapeRendering="crispEdges"
    >
      <rect width={total} height={total} rx="1.4" fill="#ffffff" />
      {cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x + quiet} y={y + quiet} width="1" height="1" fill="#05070c" />
      ))}
    </svg>
  );
}
