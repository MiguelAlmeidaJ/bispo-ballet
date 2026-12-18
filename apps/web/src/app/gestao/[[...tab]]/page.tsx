import { notFound } from 'next/navigation';
import { AdminContent } from '@/features/admin/admin-content';
import { financeTabs } from '@/features/admin/finance-content';
import { requireRole } from '@/lib/server-api';

const tabs = [
  'painel',
  'matriculas',
  'alunos',
  'alunas',
  'turmas',
  'chamada',
  'avaliacoes',
  'recordacoes',
  'financeiro',
  'cobranca',
  'contratos',
  'avisos',
  'config',
];

export default async function AdminPage({
  params,
  searchParams,
}: {
  params: Promise<{ tab?: string[] }>;
  searchParams: Promise<{
    turma?: string;
    data?: string;
    busca?: string;
    mes?: string;
    situacao?: string;
    ano?: string;
    regime?: string;
  }>;
}) {
  const [{ tab = ['painel'] }, filters] = await Promise.all([
    params,
    searchParams,
  ]);
  const [section, subpage = 'resumo'] = tab;
  if (
    !tabs.includes(section) ||
    (section === 'financeiro'
      ? tab.length > 2 || !Object.hasOwn(financeTabs, subpage)
      : tab.length !== 1)
  )
    notFound();
  await requireRole('ADMIN');
  return (
    <AdminContent
      section={section}
      financeTab={subpage as keyof typeof financeTabs}
      filters={filters}
    />
  );
}
