import { SettingsClient } from '@/components/app/settings-client';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Alerts & settings' };

export default async function SettingsPage() {
  const store = await getStore();
  const [config, alerts, dossiers] = await Promise.all([store.getAlertConfig(), store.listAlerts(20), store.listDossiers(300)]);
  return (
    <SettingsClient
      initialConfig={config}
      alerts={alerts}
      storage={store.kind}
      now={Date.now()}
      simulatedCount={dossiers.filter((d) => d.meta?.simulated === true).length}
      totalDossiers={dossiers.length}
    />
  );
}
