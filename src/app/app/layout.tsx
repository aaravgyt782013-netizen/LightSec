import type { Metadata } from 'next';
import { AppSidebar } from '@/components/app/sidebar';
import { authEnabled } from '@/lib/auth';
import { getStore } from '@/lib/store';

export const metadata: Metadata = {
  title: 'Dashboard',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const store = await getStore().catch(() => null);
  return (
    <div className="relative min-h-screen bg-ink-950">
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute inset-0 grid-bg opacity-60 [mask-image:radial-gradient(ellipse_70%_50%_at_50%_0%,#000_40%,transparent_100%)]" />
        <div className="absolute left-1/2 top-[-18rem] h-[36rem] w-[60rem] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(184,240,61,0.08),transparent_62%)]" />
      </div>
      <div className="flex min-h-screen flex-col lg:flex-row">
        <AppSidebar storage={store?.kind ?? 'memory'} locked={authEnabled()} />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
