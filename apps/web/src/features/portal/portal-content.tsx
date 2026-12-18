import Link from 'next/link';
import { Download } from 'lucide-react';
import { Badge, Empty, Heading, Panel, Table } from '@/components/ui';
import { criteria, localDate, money, shortDate, weekdays } from '@/lib/format';
import type { Notice, Photo, Portal } from '@/lib/types';

export function PhotoGallery({ photos }: { photos: Photo[] }) {
  if (!photos.length) return <Empty>Nenhuma foto publicada.</Empty>;
  return (
    <div className="grid three">
      {photos.map((photo) => (
        <figure className="card photo stack compact" key={photo.id}>
          <a
            href={`/api/files/photos/${photo.id}`}
            target="_blank"
            rel="noreferrer"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- As fotos privadas exigem o cookie do navegador. */}
            <img
              src={`/api/files/photos/${photo.id}`}
              alt={photo.caption || 'Foto da turma na Bispo Ballet'}
              loading="lazy"
            />
          </a>
          <figcaption>
            <p>{photo.caption}</p>
            <p className="small muted">
              {shortDate(photo.date)} ·{' '}
              {photo.students.map((student) => student.name).join(', ')}
            </p>
          </figcaption>
          <a
            href={`/api/files/photos/${photo.id}`}
            download
            className="btn sm fit"
          >
            <Download size={16} />
            Baixar foto
          </a>
        </figure>
      ))}
    </div>
  );
}

function NoticeList({ notices }: { notices: Notice[] }) {
  if (!notices.length) return <Empty>Nenhum aviso publicado.</Empty>;
  return notices.map((notice) => (
    <article className="card stack compact" key={notice.id}>
      <p className="small muted">{shortDate(notice.createdAt)}</p>
      <h3>{notice.title}</h3>
      <p className="preserve">{notice.body}</p>
    </article>
  ));
}

function frequency(student: Portal['students'][number]) {
  const total = student.attendance.length;
  const present = student.attendance.filter((item) => item.present).length;
  return total
    ? `${Math.round((100 * present) / total)}% · ${present} de ${total} aulas`
    : 'Nenhuma chamada registrada';
}

function nextLesson(student: Portal['students'][number]) {
  if (student.status !== 'ACTIVE') return 'Aguardando matrícula ativa';
  const date = new Date(localDate() + 'T00:00:00Z');
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
  for (let offset = 0; offset <= 7; offset++) {
    const weekday = (date.getUTCDay() + offset) % 7;
    const lesson = student.group.lessons.find(
      (item) =>
        item.weekday === weekday && (offset > 0 || item.startsAt >= time),
    );
    if (lesson)
      return `${offset === 0 ? 'Hoje' : offset === 1 ? 'Amanhã' : weekdays[weekday]} · ${lesson.startsAt}`;
  }
  return 'Sem aula programada';
}

export function PortalPageContent({
  tab,
  data,
}: {
  tab: string;
  data: Portal;
}) {
  switch (tab) {
    case 'aulas':
      return (
        <>
          <Heading title="Aulas e frequência" />
          {data.students.map((student) => (
            <Panel key={student.id} title={student.name}>
              <p>
                {student.group.name} · {student.group.room} ·{' '}
                {frequency(student)}
              </p>
              <div className="grid three">
                {student.group.lessons.map((lesson) => (
                  <div
                    className="lesson"
                    key={`${lesson.weekday}-${lesson.startsAt}`}
                  >
                    {weekdays[lesson.weekday]} · {lesson.startsAt}–
                    {lesson.endsAt}
                  </div>
                ))}
              </div>
              {student.attendance.length > 0 && (
                <Table headers={['Data', 'Presença']}>
                  {student.attendance.map((mark) => (
                    <tr key={mark.attendance.date}>
                      <td>{shortDate(mark.attendance.date)}</td>
                      <td>{mark.present ? 'Presente' : 'Falta'}</td>
                    </tr>
                  ))}
                </Table>
              )}
            </Panel>
          ))}
        </>
      );
    case 'avaliacoes':
      return (
        <>
          <Heading title="Avaliações" />
          {data.students.map((student) => (
            <Panel key={student.id} title={student.name}>
              {student.evaluations.length ? (
                student.evaluations.map((item) => (
                  <article key={item.id} className="stack compact">
                    <h3>
                      {item.term}º trimestre de {item.year}
                    </h3>
                    <dl className="grade-grid">
                      {criteria.map(([key, label]) => (
                        <div key={key}>
                          <dt>{label}</dt>
                          <dd>{item[key]} / 5</dd>
                        </div>
                      ))}
                    </dl>
                    {item.comment && <p className="preserve">{item.comment}</p>}
                  </article>
                ))
              ) : (
                <p className="muted">Nenhuma avaliação publicada.</p>
              )}
            </Panel>
          ))}
        </>
      );
    case 'recordacoes':
      return (
        <>
          <Heading title="Recordações" />
          <PhotoGallery photos={data.photos} />
        </>
      );
    case 'financeiro':
      return (
        <>
          <Heading title="Financeiro" />
          {data.paymentDirections && (
            <Panel title="Como pagar">
              <p className="preserve">{data.paymentDirections}</p>
            </Panel>
          )}
          {data.charges.length ? (
            <div className="card">
              <Table
                headers={[
                  'Aluno',
                  'Cobrança',
                  'Vencimento',
                  'Valor',
                  'Situação',
                ]}
              >
                {data.charges.map((charge) => (
                  <tr key={charge.id}>
                    <td>{charge.student.name}</td>
                    <td>
                      {charge.kind === 'ENROLLMENT'
                        ? 'Matrícula'
                        : 'Mensalidade'}
                    </td>
                    <td>{shortDate(charge.dueDate)}</td>
                    <td>{money(charge.currentAmount)}</td>
                    <td>
                      <Badge status={charge.status} />
                      {charge.payment && (
                        <>
                          <p className="small muted">
                            {shortDate(charge.payment.date)} ·{' '}
                            {charge.payment.method}
                          </p>
                          <a
                            className="small"
                            href={`/api/files/receipts/${charge.id}`}
                          >
                            Baixar recibo
                          </a>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </Table>
            </div>
          ) : (
            <Empty>Nenhuma cobrança disponível.</Empty>
          )}
        </>
      );
    case 'contrato':
      return (
        <>
          <Heading title="Contrato" />
          {data.students.map((student) => (
            <Panel key={student.id} title={student.name}>
              {student.enrollments.length ? (
                student.enrollments.map((enrollment) => (
                  <div key={enrollment.number} className="stack compact">
                    <div className="row">
                      <strong>
                        {enrollment.schoolYear} · Matrícula nº{' '}
                        {enrollment.number}
                      </strong>
                      <Badge status={enrollment.status} />
                    </div>
                    {enrollment.endedOn && (
                      <p className="small muted">
                        Cancelada em {shortDate(enrollment.endedOn)}
                      </p>
                    )}
                    {enrollment.contract && (
                      <>
                        <p>
                          Assinado por {enrollment.contract.signedBy} em{' '}
                          {shortDate(enrollment.contract.signedAt)}.
                        </p>
                        <a
                          className="btn fit"
                          href={`/api/files/contracts/${enrollment.contract.id}`}
                        >
                          <Download size={16} />
                          Baixar contrato assinado
                        </a>
                      </>
                    )}
                  </div>
                ))
              ) : (
                <p className="muted">Nenhum contrato disponível.</p>
              )}
            </Panel>
          ))}
        </>
      );
    case 'avisos':
      return (
        <>
          <Heading title="Avisos" />
          <NoticeList notices={data.notices} />
        </>
      );
    default: {
      const overdue = data.charges.filter(
        (charge) => charge.status === 'OVERDUE',
      );
      const next = data.charges.find(
        (charge) => charge.status === 'OPEN' || charge.status === 'DUE',
      );
      return (
        <>
          <div className="welcome stack compact">
            <p className="eyebrow">Área do aluno</p>
            <Heading title={`Olá, ${data.name.split(' ')[0]}!`} />
            {data.students.map((student) => (
              <div key={student.id} className="row">
                {student.name} · {student.group.name}
                <Badge status={student.enrollment?.status ?? student.status} />
              </div>
            ))}
          </div>
          {overdue.length > 0 && (
            <div className="card alert row spread">
              <p>
                {overdue.length} cobrança(s) em atraso ·{' '}
                <strong>
                  {money(
                    overdue.reduce(
                      (sum, charge) => sum + charge.currentAmount,
                      0,
                    ),
                  )}
                </strong>
              </p>
              <Link className="btn sm" href="/portal/financeiro">
                Ver financeiro
              </Link>
            </div>
          )}
          <div className="grid three">
            <Panel title="Próximo pagamento">
              {next ? (
                <p>
                  {money(next.currentAmount)} · {shortDate(next.dueDate)}
                </p>
              ) : (
                <p className="muted">Nenhum pagamento a vencer.</p>
              )}
            </Panel>
            {data.students.map((student) => (
              <Panel key={student.id} title={student.name}>
                <p>{nextLesson(student)}</p>
                <p className="small muted">{frequency(student)}</p>
              </Panel>
            ))}
          </div>
          {data.photos.length > 0 && (
            <>
              <div className="row spread">
                <h2>Recordações recentes</h2>
                <Link href="/portal/recordacoes">Ver álbum</Link>
              </div>
              <PhotoGallery photos={data.photos.slice(0, 3)} />
            </>
          )}
          {data.notices.length > 0 && (
            <>
              <h2>Último aviso</h2>
              <NoticeList notices={data.notices.slice(0, 1)} />
            </>
          )}
        </>
      );
    }
  }
}
