'use client';

import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

export function CopyButton({
  value,
  label = 'Copy',
  copiedLabel = 'Copied',
  className,
  variant = 'ghost',
}: {
  value: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
  variant?: 'ghost' | 'primary' | 'bare' | 'barebtn';
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        // ignore
      }
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  const cls =
    variant === 'bare'
      ? cn('inline-flex items-center gap-1.5 text-xs text-mist-300 hover:text-mist-100 transition-colors', className)
      : variant === 'barebtn'
        ? className
        : cn('btn btn-sm', variant === 'primary' ? 'btn-primary' : 'btn-ghost', className);

  return (
    <button type="button" onClick={copy} className={cls} aria-label={copied ? copiedLabel : label}>
      {copied ? <Check className="h-3.5 w-3.5 text-ok" /> : <Copy className="h-3.5 w-3.5" />}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}
