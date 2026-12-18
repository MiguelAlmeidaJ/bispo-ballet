import type { ReactNode } from 'react';
import { AdminShell } from '@/features/admin/admin-shell';
import { requireRole } from '@/lib/server-api';

export const metadata = { title: 'Gestão da escola' };

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requireRole('ADMIN');
  return <AdminShell email={session.email}>{children}</AdminShell>;
}
