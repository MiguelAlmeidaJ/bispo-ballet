import type { ReactNode } from 'react';
import { DashboardShell } from '@/features/dashboard/shell';
import { requireRole } from '@/lib/server-api';

export const metadata = { title: 'Área do aluno' };

export default async function PortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requireRole('FAMILY');
  return (
    <DashboardShell name={session.family?.name ?? session.email}>
      {children}
    </DashboardShell>
  );
}
