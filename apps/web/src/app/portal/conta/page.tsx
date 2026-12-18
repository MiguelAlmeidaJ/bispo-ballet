import { Heading, Panel } from '@/components/ui';
import { ContactForm } from '@/features/auth/account-forms';
import { readApi, requireRole } from '@/lib/server-api';

export default async function FamilyAccountPage() {
  await requireRole('FAMILY');
  const contact = await readApi<{
    phone: string;
    address: string;
    user: { email: string };
  }>('auth/contact', true);
  return (
    <>
      <Heading title="Minha conta" />
      <Panel title="Dados de contato">
        <p>
          E-mail de acesso: <strong>{contact.user.email}</strong>
        </p>
        <ContactForm phone={contact.phone} address={contact.address} />
      </Panel>
    </>
  );
}
