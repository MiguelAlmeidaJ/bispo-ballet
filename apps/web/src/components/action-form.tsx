'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent, type ReactNode } from 'react';
import { send } from '@/lib/api';

export function field(data: FormData, name: string) {
  return String(data.get(name) ?? '');
}
export function numberField(data: FormData, name: string) {
  return Number(field(data, name));
}
export function cents(data: FormData, name: string) {
  return Math.round(numberField(data, name) * 100);
}

export function ActionForm({
  path,
  method = 'POST',
  label = 'Salvar',
  children,
  payload,
  clear = false,
  confirm,
}: {
  path: string;
  method?: string;
  label?: string;
  children?: ReactNode;
  clear?: boolean;
  confirm?: string;
  payload?: (data: FormData) => unknown;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ text: string; failure?: boolean }>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || (confirm && !window.confirm(confirm))) return;
    const form = event.currentTarget;
    setBusy(true);
    setResult(undefined);
    try {
      await send(path, method, payload?.(new FormData(form)));
      if (clear) form.reset();
      setResult({ text: 'Salvo.' });
      router.refresh();
    } catch (error) {
      setResult({
        failure: true,
        text: error instanceof Error ? error.message : 'Tente novamente.',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack compact" onSubmit={submit}>
      {children}
      <div className="row">
        <button className="btn pri sm" disabled={busy}>
          {busy ? 'Salvando…' : label}
        </button>
        {result && (
          <span
            role={result.failure ? 'alert' : 'status'}
            className={result.failure ? 'error' : 'muted'}
          >
            {result.text}
          </span>
        )}
      </div>
    </form>
  );
}
