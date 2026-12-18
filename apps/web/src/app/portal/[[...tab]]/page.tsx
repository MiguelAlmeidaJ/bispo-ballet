import { notFound } from 'next/navigation';
import { PortalPageContent } from '@/features/portal/portal-content';
import { readApi, requireRole } from '@/lib/server-api';
import type { Portal } from '@/lib/types';

const tabs = [
  'inicio',
  'aulas',
  'avaliacoes',
  'recordacoes',
  'financeiro',
  'contrato',
  'avisos',
];

export default async function PortalPage({
  params,
}: {
  params: Promise<{ tab?: string[] }>;
}) {
  const { tab = ['inicio'] } = await params;
  if (tab.length !== 1 || !tabs.includes(tab[0])) notFound();
  await requireRole('FAMILY');
  return (
    <PortalPageContent
      tab={tab[0]}
      data={await readApi<Portal>('portal', true)}
    />
  );
}
