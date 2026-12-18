'use client';

import {
  Album,
  CalendarDays,
  ClipboardCheck,
  FileSignature,
  GraduationCap,
  House,
  Megaphone,
  UserRound,
  Wallet,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { SignOut } from './sign-out';

const familyMenu = [
  ['', 'Início', House],
  ['matricula', 'Matrículas', ClipboardCheck],
  ['aulas', 'Aulas e frequência', CalendarDays],
  ['avaliacoes', 'Avaliações', GraduationCap],
  ['recordacoes', 'Recordações', Album],
  ['financeiro', 'Financeiro', Wallet],
  ['contrato', 'Contrato', FileSignature],
  ['avisos', 'Avisos', Megaphone],
  ['conta', 'Minha conta', UserRound],
] as const;
export function DashboardShell({
  name,
  children,
}: {
  name: string;
  children: ReactNode;
}) {
  const currentPath = usePathname();
  const base = '/portal';

  return (
    <div className="dashboard">
      <aside className="sidebar">
        <Link className="brand" href="/">
          <Image src="/brand/simbolo.png" alt="" width={40} height={40} />
          <span>Bispo Ballet</span>
        </Link>
        <div className="identity">
          <strong>{name}</strong>
          <p className="muted small">Área do aluno</p>
        </div>
        <nav aria-label="Menu da família">
          {familyMenu.map(([slug, label, Icon]) => {
            const href = slug ? `${base}/${slug}` : base;
            const active =
              currentPath === href ||
              (slug && currentPath.startsWith(href + '/'));
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={18} />
                {label}
              </Link>
            );
          })}
        </nav>
        <SignOut loginPath="/entrar" />
      </aside>
      <main className="dashboard-main stack">{children}</main>
    </div>
  );
}
