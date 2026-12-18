import Link from 'next/link';
import { Download } from 'lucide-react';
import { Badge, Empty, Heading, Panel, Table } from '@/components/ui';
import { IssueRecovery } from '@/features/auth/account-forms';
import { PhotoGallery } from '@/features/portal/portal-content';
import { localDate, money, shortDate, weekdays } from '@/lib/format';
import { readApi } from '@/lib/server-api';
import type {
  Assessment,
  Catalog,
  Contract,
  Enrollment,
  Finance,
  FinanceEvent,
  Notice,
  Person,
  Photo,
  Settings,
  Student,
} from '@/lib/types';
import { ChargeTable, FinanceContent, financeTabs } from './finance-content';
import { ChargePaymentForm } from './finance-forms';
import {
  AttendanceForm,
  CancelEnrollmentForm,
  EnrollmentDecision,
  EvaluationForm,
  GroupForm,
  NoticeForm,
  PhotoForm,
  RemoveButton,
  SettingsForm,
  StudentForm,
} from './school-forms';

const admin = <T,>(path: string) => readApi<T>(`admin/${path}`, true);

export async function AdminContent({
  section,
  financeTab,
  filters,
}: {
  section: string;
  financeTab: keyof typeof financeTabs;
  filters: {
    turma?: string;
    data?: string;
    busca?: string;
    mes?: string;
    situacao?: string;
    ano?: string;
    regime?: string;
  };
}) {
  const today = localDate();
  switch (section) {
    case 'matriculas': {
      const [items, finance] = await Promise.all([
        admin<Enrollment[]>('enrollments'),
        admin<Finance>('finance'),
      ]);
      return (
        <>
          <Heading
            title="Matrículas do site"
            description="Confira as pré-matrículas e confirme os pagamentos recebidos."
          />
          {items.length === 0 && <Empty>Nenhuma pré-matrícula recebida.</Empty>}
          {items.map((item) => {
            const fee = item.charges[0];
            const openCharge = finance.charges.find(
              (charge) => charge.id === fee?.id && !charge.payment,
            );
            return (
              <article className="card stack" key={item.id}>
                <div className="row spread">
                  <h2>
                    #{item.number} · {item.student.name}
                  </h2>
                  <Badge status={item.status} />
                </div>
                <p>
                  {item.group.name} · {item.schoolYear} ·{' '}
                  {item.student.family.name} · {item.student.family.phone}
                </p>
                {item.endedOn && (
                  <p className="small muted">
                    Cancelada em {shortDate(item.endedOn)} · {item.endReason}
                  </p>
                )}
                {item.status === 'APPROVED' && (
                  <details>
                    <summary>Cancelar matrícula</summary>
                    <CancelEnrollmentForm id={item.id} today={today} />
                  </details>
                )}
                <p className="small muted">
                  Reserva até {shortDate(item.reservedUntil)}
                  {fee ? ` · Taxa de ${money(fee.amount)}` : ''}
                </p>
                {item.status === 'PENDING' && (
                  <>
                    {openCharge && finance.accounts.length > 0 && (
                      <details>
                        <summary>Registrar pagamento da matrícula</summary>
                        <ChargePaymentForm
                          charge={openCharge}
                          accounts={finance.accounts}
                          today={today}
                        />
                      </details>
                    )}
                    <div className="row">
                      {(fee?.payment || fee?.amount === 0) && (
                        <EnrollmentDecision id={item.id} approved />
                      )}
                      <EnrollmentDecision id={item.id} approved={false} />
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </>
      );
    }
    case 'alunas':
    case 'alunos': {
      const [students, catalog] = await Promise.all([
        admin<Student[]>('students'),
        readApi<Catalog>('catalog'),
      ]);
      const query = (filters.busca ?? '').trim().toLocaleLowerCase('pt-BR');
      const filtered = students.filter(
        (student) =>
          (!filters.turma || student.groupId === filters.turma) &&
          `${student.name} ${student.family.name}`
            .toLocaleLowerCase('pt-BR')
            .includes(query),
      );
      return (
        <>
          <Heading title="Alunos" />
          <form className="card row" method="get">
            <label>
              Buscar por nome
              <input type="search" name="busca" defaultValue={query} />
            </label>
            <label>
              Turma
              <select name="turma" defaultValue={filters.turma ?? ''}>
                <option value="">Todas</option>
                {catalog.groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn sm">Buscar</button>
          </form>
          {filtered.length === 0 && <Empty>Nenhum aluno encontrado.</Empty>}
          {filtered.map((student) => (
            <article className="card stack compact" key={student.id}>
              <div className="row spread">
                <h2>{student.name}</h2>
                <Badge status={student.status} />
              </div>
              <p>
                {student.group.name} · Nascimento em{' '}
                {shortDate(student.birthDate)}
              </p>
              <p className="small muted">
                {student.family.name} · {student.family.phone}
              </p>
              {student.status === 'PENDING' ? (
                <Link href="/gestao/matriculas">Consultar pré-matrícula</Link>
              ) : (
                <details>
                  <summary>Editar aluno</summary>
                  <StudentForm student={student} groups={catalog.groups} />
                </details>
              )}
              <details>
                <summary>Recuperar acesso da família</summary>
                <IssueRecovery familyId={student.family.id} />
              </details>
            </article>
          ))}
        </>
      );
    }
    case 'turmas': {
      const { groups } = await readApi<Catalog>('catalog');
      return (
        <>
          <Heading title="Turmas e quadro" />
          <Panel title="Quadro semanal">
            <div className="week">
              {weekdays.map((day, index) => (
                <div key={day}>
                  <h3>{day}</h3>
                  {groups
                    .flatMap((group) =>
                      group.lessons
                        .filter((lesson) => lesson.weekday === index)
                        .map((lesson) => ({ lesson, group })),
                    )
                    .sort((a, b) =>
                      a.lesson.startsAt.localeCompare(b.lesson.startsAt),
                    )
                    .map(({ lesson, group }) => (
                      <div className="lesson" key={group.id + lesson.startsAt}>
                        <strong>{group.name}</strong>
                        <br />
                        {lesson.startsAt}–{lesson.endsAt} · {group.room}
                      </div>
                    ))}
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="Nova turma">
            <GroupForm />
          </Panel>
          {groups.map((group) => (
            <Panel title={group.name} key={group.id}>
              <p>
                {group.room} · {group.available} de {group.capacity} vagas
                livres
              </p>
              <details>
                <summary>Editar turma</summary>
                <GroupForm group={group} />
              </details>
            </Panel>
          ))}
        </>
      );
    }
    case 'chamada': {
      const { groups } = await readApi<Catalog>('catalog');
      const groupId =
        groups.find((group) => group.id === filters.turma)?.id ?? groups[0]?.id;
      const date = /^\d{4}-\d{2}-\d{2}$/.test(filters.data ?? '')
        ? filters.data!
        : today;
      const list = groupId
        ? await admin<(Person & { present: boolean })[]>(
            `attendance?${new URLSearchParams({ groupId, date })}`,
          )
        : [];
      return (
        <>
          <Heading title="Chamada" />
          {groupId && (
            <form className="card row" method="get">
              <label>
                Turma
                <select name="turma" defaultValue={groupId}>
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Data
                <input
                  name="data"
                  type="date"
                  defaultValue={date}
                  max={today}
                  required
                />
              </label>
              <button className="btn sm">Carregar turma</button>
            </form>
          )}
          {groupId && list.length ? (
            <Panel title={`Presenças de ${shortDate(date)}`}>
              <AttendanceForm
                key={groupId + date}
                students={list}
                groupId={groupId}
                date={date}
              />
            </Panel>
          ) : (
            <Empty>Nenhum aluno disponível para chamada nesta turma.</Empty>
          )}
        </>
      );
    }
    case 'avaliacoes': {
      const [students, evaluations, catalog] = await Promise.all([
        admin<Student[]>('students'),
        admin<Assessment[]>('evaluations'),
        readApi<Catalog>('catalog'),
      ]);
      const year = catalog.settings?.year ?? Number(today.slice(0, 4));
      const active = students.filter((student) => student.status === 'ACTIVE');
      return (
        <>
          <Heading title="Avaliações" />
          {active.length ? (
            <Panel title="Publicar avaliação trimestral">
              <EvaluationForm students={active} year={year} />
            </Panel>
          ) : (
            <Empty>Nenhum aluno ativo para avaliar.</Empty>
          )}
          {evaluations.map((evaluation) => (
            <Panel
              key={evaluation.id}
              title={`${evaluation.student?.name} · ${evaluation.term}º trimestre de ${evaluation.year}`}
            >
              <p>{evaluation.comment || 'Sem comentários.'}</p>
              <details>
                <summary>Editar avaliação</summary>
                <EvaluationForm
                  students={students}
                  year={year}
                  evaluation={evaluation}
                />
              </details>
            </Panel>
          ))}
        </>
      );
    }
    case 'recordacoes': {
      const [students, photos] = await Promise.all([
        admin<Student[]>('students'),
        admin<Photo[]>('photos'),
      ]);
      const active = students.filter((student) => student.status === 'ACTIVE');
      return (
        <>
          <Heading title="Recordações" />
          {active.length > 0 && (
            <Panel title="Publicar foto">
              <PhotoForm students={active} today={today} />
            </Panel>
          )}
          {photos.length ? (
            <div className="grid three">
              {photos.map((photo) => (
                <div className="stack compact" key={photo.id}>
                  <div className="single-photo">
                    <PhotoGallery photos={[photo]} />
                  </div>
                  <RemoveButton
                    path={`admin/photos/${photo.id}`}
                    label="Excluir foto"
                    confirm="Excluir esta foto do portal de todas as famílias selecionadas?"
                  />
                </div>
              ))}
            </div>
          ) : (
            <Empty>Nenhuma foto publicada.</Empty>
          )}
        </>
      );
    }
    case 'financeiro':
      return (
        <FinanceContent
          tab={financeTab}
          data={await admin<Finance>('finance')}
          history={
            financeTab === 'historico'
              ? await admin<FinanceEvent[]>('finance/history')
              : undefined
          }
          filters={filters}
          today={today}
        />
      );
    case 'cobranca': {
      const data = await admin<Finance>('finance');
      return (
        <>
          <Heading
            title="Cobrança"
            description="Matrículas e mensalidades em atraso."
          />
          <ChargeTable
            charges={data.charges.filter(
              (charge) => charge.status === 'OVERDUE',
            )}
            data={data}
            today={today}
            collection
          />
        </>
      );
    }
    case 'contratos': {
      const contracts = await admin<
        (Contract & {
          enrollment: { number: number; student: { name: string } };
        })[]
      >('contracts');
      return (
        <>
          <Heading title="Contratos" />
          {contracts.length ? (
            <div className="card">
              <Table headers={['Aluno', 'Responsável', 'Data', 'Arquivo']}>
                {contracts.map((contract) => (
                  <tr key={contract.id}>
                    <td>{contract.enrollment.student.name}</td>
                    <td>{contract.signedBy}</td>
                    <td>{shortDate(contract.signedAt)}</td>
                    <td>
                      <a
                        className="btn sm"
                        href={`/api/files/contracts/${contract.id}`}
                      >
                        <Download size={16} />
                        Baixar
                      </a>
                    </td>
                  </tr>
                ))}
              </Table>
            </div>
          ) : (
            <Empty>Nenhum contrato assinado.</Empty>
          )}
        </>
      );
    }
    case 'avisos': {
      const notices = await admin<Notice[]>('notices');
      return (
        <>
          <Heading title="Avisos" />
          <Panel title="Novo aviso">
            <NoticeForm />
          </Panel>
          {notices.map((notice) => (
            <Panel key={notice.id} title={notice.title}>
              <p className="small muted">{shortDate(notice.createdAt)}</p>
              <p className="preserve">{notice.body}</p>
              <details>
                <summary>Editar aviso</summary>
                <NoticeForm notice={notice} />
              </details>
              <RemoveButton
                path={`admin/notices/${notice.id}`}
                label="Excluir aviso"
                confirm="Excluir este aviso do mural das famílias?"
              />
            </Panel>
          ))}
        </>
      );
    }
    case 'config': {
      const settings = await admin<Settings | null>('settings');
      return (
        <>
          <Heading title="Configurações" />
          {settings ? (
            <Panel title="Ano letivo, matrícula e contrato">
              <SettingsForm settings={settings} />
            </Panel>
          ) : (
            <Empty>
              Carregue o catálogo inicial para configurar o ano letivo.
            </Empty>
          )}
        </>
      );
    }
    default: {
      const [students, enrollments, finances, catalog] = await Promise.all([
        admin<Student[]>('students'),
        admin<Enrollment[]>('enrollments'),
        admin<Finance>('finance'),
        readApi<Catalog>('catalog'),
      ]);
      const cards = [
        {
          label: 'Alunos ativos',
          value: students.filter((student) => student.status === 'ACTIVE')
            .length,
          href: '/gestao/alunas',
        },
        {
          label: 'Pré-matrículas',
          value: enrollments.filter((item) => item.status === 'PENDING').length,
          href: '/gestao/matriculas',
        },
        {
          label: 'Turmas',
          value: catalog.groups.length,
          href: '/gestao/turmas',
        },
        {
          label: 'Em atraso',
          value: money(
            finances.charges
              .filter((charge) => charge.status === 'OVERDUE')
              .reduce((sum, charge) => sum + charge.currentAmount, 0),
          ),
          href: '/gestao/cobranca',
        },
      ];
      return (
        <>
          <Heading
            title="Painel"
            description={`Bispo Ballet · ${shortDate(today)}`}
          />
          <div className="grid four">
            {cards.map((card) => (
              <Link className="card metric" href={card.href} key={card.href}>
                <p className="muted">{card.label}</p>
                <p className="price">{card.value}</p>
              </Link>
            ))}
          </div>
          <Panel title="Ocupação das turmas">
            {catalog.groups.length ? (
              <Table headers={['Turma', 'Ocupadas', 'Disponíveis']}>
                {catalog.groups.map((group) => (
                  <tr key={group.id}>
                    <td>{group.name}</td>
                    <td>
                      {group.capacity - group.available} / {group.capacity}
                    </td>
                    <td>{group.available}</td>
                  </tr>
                ))}
              </Table>
            ) : (
              <p className="muted">Nenhuma turma cadastrada.</p>
            )}
          </Panel>
        </>
      );
    }
  }
}
