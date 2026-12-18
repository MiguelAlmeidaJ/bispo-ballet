import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { ApiError, parseApi } from './api';

const origin = process.env.API_ORIGIN ?? 'http://127.0.0.1:3001';

export async function readApi<T>(
  path: string,
  privateRequest = false,
): Promise<T> {
  const cookie = privateRequest
    ? (await cookies()).get('bispo_session')
    : undefined;
  return parseApi<T>(
    await fetch(`${origin}/api/${path}`, {
      cache: 'no-store',
      headers: cookie ? { Cookie: `bispo_session=${cookie.value}` } : undefined,
    }),
  );
}

export const requireRole = cache(async (role: 'ADMIN' | 'FAMILY') => {
  const login = role === 'ADMIN' ? '/entrar/gestao' : '/entrar';
  const session = await readApi<{
    role: string;
    email: string;
    family: { name: string } | null;
  }>('auth/session', true).catch((error: unknown) => {
    if (
      error instanceof ApiError &&
      (error.status === 401 || error.status === 403)
    )
      redirect(login);
    throw error;
  });
  if (session.role !== role) redirect(login);
  return session;
});
