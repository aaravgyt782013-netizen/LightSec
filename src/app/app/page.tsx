import { OverviewClient } from '@/components/app/overview-client';
import { getDashboardData } from '@/lib/dashboard';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function AppOverviewPage() {
  const store = await getStore();
  const data = await getDashboardData(store, { dossierLimit: 300, eventLimit: 60 });
  return <OverviewClient data={data} />;
}
