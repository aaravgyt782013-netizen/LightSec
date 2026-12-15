'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Bot,
  ChevronRight,
  Database,
  FileText,
  Globe,
  LayoutDashboard,
  Link2,
  Menu,
  Plus,
  Radar,
  Settings,
  Shield,
  ShieldCheck,
  X,
} from 'lucide-react';
import { LockButton } from '@/components/app/lock-button';
import { Logo, LogoMark } from '@/components/logo';
import { cn } from '@/lib/utils';

const NAV = [
  { href: '/app', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/app/traps', label: 'Traps', icon: Link2 },
  { href: '/app/dossiers', label: 'Dossiers', icon: FileText },
  { href: '/app/simulator', label: 'Simulator', icon: Bot },
  { href: '/app/security', label: 'Security center', icon: ShieldCheck },
  { href: '/app/settings', label: 'Alerts & settings', icon: Settings },
];

export function AppSidebar({ storage, locked = false, version = '1.0' }: { storage: string; locked?: boolean; version?: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const isActive = (item: (typeof NAV)[number]) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);

  const nav = (
    <nav className="flex flex-1 flex-col gap-1">
      {NAV.map((item) => {
        const active = isActive(item);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
              active
                ? 'bg-signal/[0.09] text-mist-100 shadow-[inset_0_0_0_1px_rgba(184,240,61,0.22)]'
                : 'text-mist-300 hover:bg-ink-800/70 hover:text-mist-100',
            )}
          >
            <item.icon className={cn('h-[18px] w-[18px] shrink-0', active ? 'text-signal' : 'text-mist-400 group-hover:text-mist-200')} />
            <span className="flex-1">{item.label}</span>
            {active && <ChevronRight className="h-3.5 w-3.5 text-signal/70" />}
          </Link>
        );
      })}
    </nav>
  );

  const sidebarInner = (
    <div className="flex h-full flex-col gap-5 p-4">
      <Link href="/" className="flex items-center gap-2.5 px-2 pt-1">
        <Logo />
      </Link>

      <Link href="/app/traps" className="btn btn-primary w-full justify-center">
        <Plus className="h-4 w-4" />
        New trap
      </Link>

      {nav}

      <div className="rounded-xl border border-ink-700 bg-ink-900/60 p-3">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-signal/10 text-signal">
            <Radar className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-mist-100">Trap network online</div>
            <div className="truncate font-mono text-[10px] text-mist-400">watching /r/* links</div>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between text-[10px] text-mist-400">
          <span className="inline-flex items-center gap-1.5">
            <Database className="h-3 w-3" />
            storage · {storage}
          </span>
          <span className="font-mono">v{version}</span>
        </div>
      </div>

      {locked && <LockButton />}

      <div className="flex items-center justify-between border-t border-ink-800 px-1 pt-3 text-[11px] text-mist-400">
        <Link href="/" className="inline-flex items-center gap-1.5 transition-colors hover:text-mist-100">
          <Globe className="h-3.5 w-3.5" />
          Public site
        </Link>
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-mist-400">
          <Shield className="h-3 w-3 text-signal" />
          {locked ? 'locked' : 'defensive'}
        </span>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-ink-700/70 bg-ink-950/85 px-4 backdrop-blur-xl lg:hidden">
        <Link href="/app" className="flex items-center gap-2">
          <LogoMark size={26} />
          <span className="text-sm font-semibold">
            Light<span className="text-signal">Sec</span>
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <Link href="/app/traps" className="btn btn-primary btn-sm">
            <Plus className="h-3.5 w-3.5" />
            Trap
          </Link>
          <button type="button" onClick={() => setOpen(true)} className="btn btn-ghost btn-sm px-2.5" aria-label="Open navigation">
            <Menu className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close navigation" className="absolute inset-0 bg-ink-950/70 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] border-r border-ink-700 bg-ink-900 shadow-2xl">
            <button type="button" onClick={() => setOpen(false)} className="absolute right-3 top-3 btn btn-ghost btn-sm px-2" aria-label="Close navigation">
              <X className="h-4 w-4" />
            </button>
            {sidebarInner}
          </div>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[264px] shrink-0 border-r border-ink-800 bg-ink-900/60 lg:block">
        {sidebarInner}
      </aside>
    </>
  );
}
