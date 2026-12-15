import Link from 'next/link';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { LogoMark } from '@/components/logo';

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center gap-5 px-6 text-center">
      <div className="pointer-events-none absolute inset-0 -z-10 grid-bg [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000,transparent)]" />
      <LogoMark size={48} />
      <div className="font-mono text-xs uppercase tracking-[0.2em] text-danger">404 · no trap here</div>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">This link isn’t part of the network.</h1>
      <p className="max-w-md text-sm text-mist-400">
        The page you’re looking for doesn’t exist or was removed. If you were following a trap link, its owner may
        have paused or deleted it.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link href="/" className="btn btn-primary">
          <ArrowLeft className="h-4 w-4" />
          Back to LightSec
        </Link>
        <Link href="/app" className="btn btn-ghost">
          <ShieldAlert className="h-4 w-4" />
          Open dashboard
        </Link>
      </div>
    </div>
  );
}
