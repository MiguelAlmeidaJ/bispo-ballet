import { Heading, Empty } from '@/components/ui';
import { EnrollmentForm } from '@/features/enrollment/enrollment-form';
import { readApi } from '@/lib/server-api';
import type { Catalog } from '@/lib/types';

export const metadata = { title: 'Matrícula' };

export default async function EnrollmentPage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string }>;
}) {
  const [{ groups, settings, today }, query] = await Promise.all([
    readApi<Catalog>('catalog'),
    searchParams,
  ]);
  return (
    <main className="wrap narrow enrollment stack">
      <Heading
        title="Matricule-se na Bispo Ballet"
        description={settings ? `Ano letivo ${settings.year}` : undefined}
      />
      {settings?.enrollmentOpen &&
      groups.some((group) => group.available > 0) ? (
        <EnrollmentForm groups={groups} today={today} preferred={query.t} />
      ) : (
        <Empty>
          {settings?.enrollmentOpen
            ? 'As turmas estão lotadas.'
            : 'As matrículas online estão fechadas.'}{' '}
          Fale com a secretaria pelo WhatsApp (32) 99114-6817.
        </Empty>
      )}
    </main>
  );
}
