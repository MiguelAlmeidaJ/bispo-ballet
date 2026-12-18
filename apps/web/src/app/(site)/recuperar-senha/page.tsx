import { Heading } from '@/components/ui';
import { RecoverPasswordForm } from '@/features/auth/account-forms';

export const metadata = {
  title: 'Recuperar senha',
  referrer: 'no-referrer' as const,
};

export default function RecoveryPage() {
  return (
    <main className="wrap narrow stack">
      <Heading title="Recuperar senha" />
      <RecoverPasswordForm />
      <p>
        Se ainda precisa de um link, fale com a secretaria pelo{' '}
        <a href="https://wa.me/5532991146817">WhatsApp</a>.
      </p>
    </main>
  );
}
