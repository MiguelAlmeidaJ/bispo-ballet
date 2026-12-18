import { notFound } from 'next/navigation';
import { LoginForm } from '@/features/auth/login-form';

export default async function LoginPage({
  params,
}: {
  params: Promise<{ area?: string[] }>;
}) {
  const { area } = await params;
  if (area && (area.length !== 1 || area[0] !== 'gestao')) notFound();
  return (
    <main className="wrap narrow">
      <LoginForm admin={area?.[0] === 'gestao'} />
    </main>
  );
}
