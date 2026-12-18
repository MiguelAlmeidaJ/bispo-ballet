'use client';

import { LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { send } from '@/lib/api';

export function SignOut({
  loginPath,
  className = 'btn sm',
}: {
  loginPath: string;
  className?: string;
}) {
  const router = useRouter();
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);

  async function logout() {
    setFailure('');
    setBusy(true);
    try {
      await send('auth/logout', 'POST');
      router.replace(loginPath);
      router.refresh();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Tente novamente.');
      setBusy(false);
    }
  }

  return (
    <>
      <button
        className={className}
        type="button"
        disabled={busy}
        onClick={logout}
      >
        <LogOut size={16} aria-hidden="true" />
        {busy ? 'Saindo…' : 'Sair'}
      </button>
      {failure && (
        <p className="error small" role="alert">
          {failure}
        </p>
      )}
    </>
  );
}
