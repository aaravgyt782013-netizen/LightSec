import { DossiersClient } from '@/components/app/dossiers-client';
import { getDashboardData } from '@/lib/dashboard';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Dossiers' };

export default async function DossiersPage() {
  const store = await getStore();
  const data = await getDashboardData(store, { dossierLimit: 400, eventLimit: 0 });
  return <DossiersClient dossiers={data.dossiers} now={data.now} />;
}
