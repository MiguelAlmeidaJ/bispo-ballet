'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { field } from '@/components/action-form';
import { send } from '@/lib/api';

export function LoginForm({ admin }: { admin: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure('');
    setBusy(true);
    const data = new FormData(event.currentTarget);
    try {
      await send('auth/login', 'POST', {
        login: field(data, 'login'),
        password: field(data, 'password'),
        role: admin ? 'ADMIN' : 'FAMILY',
      });
      router.replace(admin ? '/gestao' : '/portal');
      router.refresh();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Tente novamente.');
      setBusy(false);
    }
  }

  return (
    <form className="card login stack" onSubmit={login}>
      <Image src="/brand/simbolo.png" alt="" width={76} height={76} />
      <h1>{admin ? 'Gestão da escola' : 'Área do aluno'}</h1>
      <label>
        {admin ? 'E-mail' : 'CPF ou e-mail'}
        <input
          name="login"
          type={admin ? 'email' : 'text'}
          autoComplete="username"
          maxLength={254}
          required
        />
      </label>
      <label>
        Senha
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          maxLength={128}
          required
        />
      </label>
      {failure && (
        <p className="error" role="alert">
          {failure}
        </p>
      )}
      <button className="btn pri" disabled={busy}>
        {busy ? 'Entrando…' : 'Entrar'}
      </button>
      {!admin && (
        <div className="stack compact small muted">
          <Link href="/recuperar-senha">Esqueci minha senha</Link>
          <p>
            Primeiro acesso? <Link href="/matricula">Faça a pré-matrícula</Link>
            .
          </p>
        </div>
      )}
    </form>
  );
}
