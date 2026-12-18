import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Empty, Heading, Panel } from '@/components/ui';
import { EnrollmentForm } from '@/features/enrollment/enrollment-form';
import { readApi, requireRole } from '@/lib/server-api';
import type { Catalog, Person } from '@/lib/types';

type Candidate = Person & {
  birthDate: string;
  status: string;
  groupId: string;
};

export default async function FamilyEnrollmentPage({
  searchParams,
}: {
  searchParams: Promise<{ aluno?: string; novo?: string }>;
}) {
  const session = await requireRole('FAMILY');
  const [query, catalog, students] = await Promise.all([
    searchParams,
    readApi<Catalog>('catalog'),
    readApi<Candidate[]>('portal/enrollments/students', true),
  ]);
  const student = students.find((item) => item.id === query.aluno);
  if (query.aluno && !student) notFound();
  const mode = query.novo === '1' || student;
  return (
    <>
      <Heading
        title="Matrículas"
        description={
          catalog.settings ? `Ano letivo ${catalog.settings.year}` : undefined
        }
      />
      {!catalog.settings?.enrollmentOpen ? (
        <Empty>As matrículas online estão fechadas.</Empty>
      ) : mode ? (
        <>
          <Link href="/portal/matricula" className="fit">
            Voltar às matrículas
          </Link>
          <EnrollmentForm
            key={student?.id ?? 'new'}
            groups={catalog.groups}
            today={catalog.today}
            family={session.family!.name}
            student={student}
          />
        </>
      ) : (
        <>
          <Link className="btn pri fit" href="/portal/matricula?novo=1">
            Matricular outro aluno
          </Link>
          {students.length > 0 && (
            <Panel title="Rematrícula">
              {students.map((item) => (
                <div className="row spread" key={item.id}>
                  <span>{item.name}</span>
                  <Link
                    className="btn sm"
                    href={`/portal/matricula?aluno=${encodeURIComponent(item.id)}`}
                  >
                    Matricular novamente
                  </Link>
                </div>
              ))}
            </Panel>
          )}
        </>
      )}
    </>
  );
}
