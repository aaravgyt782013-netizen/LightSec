import { notFound } from 'next/navigation';
import { DossierDetailClient } from '@/components/app/dossier-detail-client';
import { getDossierDetail } from '@/lib/dashboard';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: `Dossier ${id}` };
}

export default async function DossierPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const store = await getStore();
  const detail = await getDossierDetail(store, id);
  if (!detail) notFound();
  return <DossierDetailClient detail={detail} />;
}
