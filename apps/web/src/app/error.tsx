'use client';

import Link from 'next/link';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="wrap narrow stack">
      <h1>Página temporariamente indisponível</h1>
      <p>Tente carregar novamente em alguns instantes.</p>
      <div className="row">
        <button className="btn pri" onClick={reset}>
          Tentar novamente
        </button>
        <Link href="/" className="btn">
          Voltar ao site
        </Link>
      </div>
    </main>
  );
}
