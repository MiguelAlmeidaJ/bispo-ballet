'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ActionForm, field } from '@/components/action-form';
import { send } from '@/lib/api';

export function ContactForm({
  phone,
  address,
}: {
  phone: string;
  address: string;
}) {
  return (
    <ActionForm
      path="auth/contact"
      method="PATCH"
      payload={(data) => ({
        phone: field(data, 'phone'),
        address: field(data, 'address'),
        currentPassword: field(data, 'currentPassword'),
      })}
    >
      <label>
        WhatsApp
        <input
          name="phone"
          type="tel"
          defaultValue={phone}
          maxLength={22}
          required
        />
      </label>
      <label>
        Endereço
        <input name="address" defaultValue={address} maxLength={240} />
      </label>
      <label>
        Confirme a senha atual
        <input
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          required
        />
      </label>
    </ActionForm>
  );
}

export function IssueRecovery({ familyId }: { familyId: string }) {
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function issue() {
    setLink('');
    setMessage('');
    setBusy(true);
    try {
      const { code } = await send<{ code: string }>(
        `auth/families/${familyId}/recovery`,
        'POST',
      );
      setLink(`${window.location.origin}/recuperar-senha#${code}`);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível gerar o link.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack compact">
      <p>
        Confirme a identidade do responsável antes de compartilhar o link. Ele
        expira em 30 minutos e pode ser usado uma vez.
      </p>
      <button className="btn sm" type="button" disabled={busy} onClick={issue}>
        {busy ? 'Gerando…' : 'Gerar link de recuperação'}
      </button>
      {link && (
        <label>
          Link para o responsável
          <input
            readOnly
            value={link}
            onFocus={(event) => event.currentTarget.select()}
          />
        </label>
      )}
      {message && (
        <p role="alert" className="error">
          {message}
        </p>
      )}
    </div>
  );
}

export function RecoverPasswordForm() {
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [failure, setFailure] = useState('');

  async function recover(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure('');
    const data = new FormData(event.currentTarget);
    const code = window.location.hash.slice(1);
    if (!/^[a-f0-9]{64}$/.test(code)) {
      setFailure('Abra o link de recuperação fornecido pela secretaria.');
      return;
    }
    if (field(data, 'password') !== field(data, 'confirmation')) {
      setFailure('As senhas devem ser iguais.');
      return;
    }
    setBusy(true);
    try {
      await send('auth/recovery', 'POST', {
        code,
        password: field(data, 'password'),
      });
      window.history.replaceState(
        window.history.state,
        '',
        window.location.pathname,
      );
      setSuccess(true);
    } catch (error) {
      setFailure(
        error instanceof Error
          ? error.message
          : 'Não foi possível redefinir a senha.',
      );
    } finally {
      setBusy(false);
    }
  }

  if (success)
    return (
      <div className="card stack">
        <p role="status">Senha alterada. Entre com a nova senha.</p>
        <Link className="btn pri" href="/entrar">
          Entrar
        </Link>
      </div>
    );
  return (
    <form className="card stack" onSubmit={recover}>
      <p>Use o link fornecido pela secretaria para escolher uma nova senha.</p>
      <label>
        Nova senha
        <input
          type="password"
          name="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={128}
          required
        />
      </label>
      <label>
        Confirme a nova senha
        <input
          type="password"
          name="confirmation"
          autoComplete="new-password"
          minLength={12}
          maxLength={128}
          required
        />
      </label>
      {failure && (
        <p role="alert" className="error">
          {failure}
        </p>
      )}
      <button className="btn pri" disabled={busy}>
        {busy ? 'Alterando…' : 'Alterar senha'}
      </button>
    </form>
  );
}
