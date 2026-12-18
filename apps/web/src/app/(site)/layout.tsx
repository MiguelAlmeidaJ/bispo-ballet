import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

const navigation = [
  ['escola', 'A escola'],
  ['professora', 'Professora'],
  ['turmas', 'Turmas'],
  ['valores', 'Valores'],
  ['contato', 'Contato'],
];

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="site">
        <div className="wrap row spread">
          <Link className="brand" href="/" aria-label="Bispo Ballet, início">
            <Image src="/brand/logo.png" alt="" width={52} height={52} />
            <span>Bispo Ballet</span>
          </Link>
          <nav className="site-nav" aria-label="Menu do site">
            {navigation.map(([id, label]) => (
              <Link href={`/#${id}`} key={id}>
                {label}
              </Link>
            ))}
          </nav>
          <div className="row">
            <Link className="btn sm" href="/entrar">
              Área do aluno
            </Link>
            <Link className="btn pri sm" href="/matricula">
              Matrícula
            </Link>
          </div>
        </div>
      </header>
      {children}
      <footer className="site-footer" id="contato">
        <div className="wrap grid three">
          <div className="stack compact">
            <Image
              src="/brand/logoBranco.png"
              alt="Bispo Ballet"
              width={118}
              height={90}
            />
            <p>Ballet clássico em Além Paraíba.</p>
          </div>
          <div className="stack compact">
            <h2>Contato</h2>
            <p>Praça da Bandeira · Além Paraíba/MG</p>
            <a href="https://wa.me/5532991146817">WhatsApp (32) 99114-6817</a>
            <a href="https://www.instagram.com/bispoballet/">
              Instagram @bispoballet
            </a>
          </div>
          <div className="stack compact">
            <h2>Secretaria</h2>
            <p>
              Segunda a sexta, 13h às 19h
              <br />
              Sábado, 8h às 11h
            </p>
            <Link href="/entrar/gestao">Acesso da gestão</Link>
          </div>
        </div>
      </footer>
    </>
  );
}
