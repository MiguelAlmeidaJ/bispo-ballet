import { ArrowRight, CalendarDays, Check } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Badge, Empty } from '@/components/ui';
import { money, weekdays } from '@/lib/format';
import { readApi } from '@/lib/server-api';
import type { Catalog } from '@/lib/types';

export default async function HomePage() {
  const { groups, settings } = await readApi<Catalog>('catalog');
  return (
    <main>
      <section className="wrap hero" id="escola">
        <div className="stack">
          <p className="eyebrow">Escola de ballet clássico · Além Paraíba</p>
          <h1>
            Onde cada passo vira <em>arte</em>.
          </h1>
          <p className="lead">
            Aulas para meninas e meninos a partir de 3 anos, jovens e adultos. A
            metodologia da escola foi desenvolvida pela professora Marcelia
            Bispo após sua formação em Dança na Universidade Federal de Viçosa.
          </p>
          <div className="row">
            <Link className="btn pri" href="/matricula">
              Fazer matrícula online <ArrowRight size={16} />
            </Link>
            <a className="btn" href="#turmas">
              Ver turmas e horários
            </a>
          </div>
          {settings?.enrollmentOpen && (
            <p className="small muted">Matrículas {settings.year} abertas</p>
          )}
        </div>
        <div className="hero-photo">
          <Image
            src="/brand/fachada.jpg"
            alt="Fachada da escola Bispo Ballet"
            fill
            sizes="(max-width: 800px) 95vw, 46vw"
            preload
          />
        </div>
      </section>
      <section
        aria-label="Missão, visão e valores"
        className="site-section alternate"
      >
        <div className="wrap grid three">
          <div className="stack compact">
            <p className="eyebrow">Missão</p>
            <h2>Formar pela dança</h2>
            <p>
              Desenvolver técnica, disciplina e sensibilidade artística,
              respeitando o tempo de cada aluno.
            </p>
          </div>
          <div className="stack compact">
            <p className="eyebrow">Visão</p>
            <h2>Referência regional</h2>
            <p>
              Ser referência em ballet na Zona da Mata e preparar alunos para
              exames e festivais.
            </p>
          </div>
          <div className="stack compact">
            <p className="eyebrow">Valores</p>
            <h2>Delicadeza com rigor</h2>
            <p>
              Respeito, excelência técnica, acolhimento, pontualidade e parceria
              com as famílias.
            </p>
          </div>
        </div>
      </section>
      <section className="site-section wrap split" id="professora">
        <div className="portrait">
          <Image
            src="/brand/prof.jpg"
            alt="Professora Marcelia Bispo"
            fill
            sizes="(max-width: 800px) 95vw, 43vw"
          />
        </div>
        <div className="stack">
          <p className="eyebrow">Direção artística</p>
          <h2>Marcelia Bispo</h2>
          <p>
            Professora, bailarina e fundadora da Bispo Ballet. Acredita que o
            ballet ensina concentração, autoconfiança e amor pela arte.
          </p>
          <ul className="credentials">
            {[
              'Formada em Dança pela Universidade Federal de Viçosa (UFV)',
              'Criadora da metodologia Bispo Ballet',
              'Premiada em festivais nacionais de dança',
            ].map((item) => (
              <li key={item}>
                <Check size={18} />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="site-section alternate" id="turmas">
        <div className="wrap stack">
          <h2>Turmas e horários</h2>
          {groups.length === 0 && <Empty>Nenhuma turma publicada.</Empty>}
          <div className="grid three">
            {groups.map((group) => (
              <article className="card stack compact" key={group.id}>
                <div className="row spread">
                  <h3>{group.name}</h3>
                  <Badge status={group.available ? 'active' : 'overdue'}>
                    {group.available
                      ? `${group.available} vaga(s)`
                      : 'Turma lotada'}
                  </Badge>
                </div>
                <p className="small muted">
                  {group.maxAge === 120
                    ? `A partir de ${group.minAge} anos`
                    : `${group.minAge} a ${group.maxAge} anos`}{' '}
                  · {group.room}
                </p>
                <p>{group.description}</p>
                <ul className="plain-list">
                  {group.lessons.map((lesson) => (
                    <li
                      className="row"
                      key={`${lesson.weekday}-${lesson.startsAt}`}
                    >
                      <CalendarDays size={16} />
                      {weekdays[lesson.weekday]} · {lesson.startsAt}–
                      {lesson.endsAt}
                    </li>
                  ))}
                </ul>
                {settings?.enrollmentOpen && group.available > 0 && (
                  <Link href={`/matricula?t=${group.id}`} className="btn sm">
                    Matricular nesta turma
                  </Link>
                )}
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="site-section wrap split">
        <div className="stack">
          <p className="eyebrow">Uniforme oficial</p>
          <h2>Salmão, com a nossa marca</h2>
          <p>
            O uniforme é obrigatório em todas as aulas e está à venda na
            secretaria.
          </p>
          <p>
            <b>Meninas</b> · Collant salmão com a logo, saia de voil, meia-calça
            rosa e sapatilha.
          </p>
          <p>
            <b>Meninos</b> · Camiseta salmão com a logo, calça ou bermuda de
            malha preta e sapatilha.
          </p>
        </div>
        <div className="uniform">
          <Image
            src="/brand/uniforme.jpg"
            alt="Uniforme salmão da Bispo Ballet"
            fill
            sizes="(max-width: 800px) 95vw, 45vw"
          />
        </div>
      </section>
      <section className="site-section alternate" id="valores">
        <div className="wrap stack">
          <h2>Valores {settings?.year}</h2>
          {settings && (
            <div className="grid three">
              <div className="card">
                <p>Matrícula</p>
                <strong className="price">
                  {money(settings.enrollmentFee)}
                </strong>
              </div>
              <div className="card accent">
                <p>Mensalidade até o dia {settings.dueDay}</p>
                <strong className="price">
                  {money(settings.tuition - settings.discount)}
                </strong>
              </div>
              <div className="card">
                <p>Mensalidade após o vencimento</p>
                <strong className="price">{money(settings.tuition)}</strong>
                <p className="small muted">
                  Multa de {settings.finePercent}% e juros de{' '}
                  {settings.interestPercent}% ao mês.
                </p>
              </div>
            </div>
          )}
          <div className="faq">
            <h3>Perguntas frequentes</h3>
            {[
              [
                'Com qual idade posso começar?',
                'A partir de 3 anos completos, na Baby Class.',
              ],
              [
                'Onde compro o uniforme?',
                'O uniforme oficial está à venda na secretaria da escola.',
              ],
              [
                'Posso fazer aula experimental?',
                'Sim. Agende pelo WhatsApp (32) 99114-6817.',
              ],
              [
                'Como acompanho o desenvolvimento do aluno?',
                'A Área do aluno reúne frequência, horários, avaliações, financeiro e contrato.',
              ],
            ].map(([question, answer]) => (
              <details key={question}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
