'use client';

import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  FileSignature,
  GraduationCap,
  Images,
  LayoutDashboard,
  Megaphone,
  Menu,
  Receipt,
  Settings,
  UserRound,
  UsersRound,
  Wallet,
  X,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId, useRef, useState, type ReactNode } from 'react';
import { SignOut } from '@/features/dashboard/sign-out';
import styles from './admin-shell.module.scss';

const sections = [
  {
    label: 'Escola',
    links: [
      ['/gestao/alunas', 'Alunos', UsersRound],
      ['/gestao/turmas', 'Turmas e quadro', CalendarDays],
      ['/gestao/chamada', 'Chamada', BookOpen],
      ['/gestao/avaliacoes', 'Avaliações', GraduationCap],
      ['/gestao/recordacoes', 'Recordações', Images],
    ],
  },
  {
    label: 'Administração',
    links: [
      ['/gestao/financeiro', 'Financeiro', Wallet],
      ['/gestao/cobranca', 'Cobrança', Receipt],
      ['/gestao/contratos', 'Contratos', FileSignature],
    ],
  },
] as const;

const shortcuts = [
  ['/gestao/matriculas', 'Matrículas', ClipboardCheck],
  ['/gestao/avisos', 'Avisos', Megaphone],
] as const;

function isCurrent(path: string, href: string) {
  if (href === '/gestao') return path === href || path === '/gestao/painel';
  if (href === '/gestao/alunas' && path === '/gestao/alunos') return true;
  return path === href || path.startsWith(href + '/');
}

export function AdminShell({
  email,
  children,
}: {
  email: string;
  children: ReactNode;
}) {
  const path = usePathname();
  const navigationId = useId();
  const accountId = useId();
  const accountPanel = useRef<HTMLDivElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [openPath, setOpenPath] = useState<string | null>(null);
  const navigationOpen = openPath === path;

  function closeNavigation() {
    setOpenPath(null);
  }

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.brandGroup}>
          <button
            ref={menuButton}
            type="button"
            className={`${styles.headerControl} ${styles.menuToggle}`}
            aria-label={
              navigationOpen ? 'Fechar menu da gestão' : 'Abrir menu da gestão'
            }
            aria-expanded={navigationOpen}
            aria-controls={navigationId}
            onClick={() => setOpenPath(navigationOpen ? null : path)}
          >
            {navigationOpen ? (
              <X size={21} aria-hidden="true" />
            ) : (
              <Menu size={21} aria-hidden="true" />
            )}
          </button>
          <Link
            className={`brand ${styles.brand}`}
            href="/gestao"
            onClick={closeNavigation}
            aria-label="Bispo Ballet, painel da gestão"
          >
            <Image src="/brand/simbolo.png" alt="" width={38} height={38} />
            <span>Bispo Ballet</span>
          </Link>
        </div>
        <nav className={styles.utilities} aria-label="Atalhos da gestão">
          {shortcuts.map(([href, label, Icon]) => (
            <Link
              key={href}
              href={href}
              className={styles.headerControl}
              aria-current={isCurrent(path, href) ? 'page' : undefined}
              onClick={closeNavigation}
              aria-label={label}
              title={label}
            >
              <Icon size={19} aria-hidden="true" />
              <span className={styles.utilityLabel}>{label}</span>
            </Link>
          ))}
          <button
            className={styles.accountTrigger}
            type="button"
            popoverTarget={accountId}
            onClick={closeNavigation}
            aria-label="Minha conta"
            title="Minha conta"
          >
            <span className={styles.accountIcon}>
              <UserRound size={18} aria-hidden="true" />
            </span>
            <span className={styles.utilityLabel}>Minha conta</span>
            <ChevronDown
              size={15}
              aria-hidden="true"
              className={styles.accountChevron}
            />
          </button>
          <div
            ref={accountPanel}
            id={accountId}
            popover="auto"
            className={styles.accountPanel}
          >
            <div className={styles.accountIdentity}>
              <p className="small muted">Gestão da escola</p>
              <strong>{email}</strong>
            </div>
            <Link
              href="/gestao/config"
              className={styles.accountItem}
              aria-current={
                isCurrent(path, '/gestao/config') ? 'page' : undefined
              }
              onClick={() => accountPanel.current?.hidePopover()}
            >
              <Settings size={17} aria-hidden="true" /> Configurações
            </Link>
            <Link
              href="/"
              className={styles.accountItem}
              onClick={() => accountPanel.current?.hidePopover()}
            >
              <ArrowUpRight size={17} aria-hidden="true" /> Ver site
            </Link>
            <SignOut
              loginPath="/entrar/gestao"
              className={styles.accountItem}
            />
          </div>
        </nav>
      </header>
      <aside
        className={styles.sidebar}
        data-open={navigationOpen}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && navigationOpen) {
            closeNavigation();
            menuButton.current?.focus();
          }
        }}
      >
        <nav
          id={navigationId}
          className={styles.sidebarNav}
          aria-label="Menu da gestão"
        >
          <Link
            href="/gestao"
            className={styles.sidebarLink}
            aria-current={isCurrent(path, '/gestao') ? 'page' : undefined}
            onClick={closeNavigation}
          >
            <LayoutDashboard size={18} aria-hidden="true" /> Painel
          </Link>
          {sections.map(({ label, links }) => (
            <div key={label} className={styles.section}>
              <p className={styles.sectionLabel}>{label}</p>
              <ul>
                {links.map(([href, title, Icon]) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className={styles.sidebarLink}
                      aria-current={isCurrent(path, href) ? 'page' : undefined}
                      onClick={closeNavigation}
                    >
                      <Icon size={18} aria-hidden="true" /> {title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </aside>
      <main className="dashboard-main stack">{children}</main>
    </div>
  );
}
