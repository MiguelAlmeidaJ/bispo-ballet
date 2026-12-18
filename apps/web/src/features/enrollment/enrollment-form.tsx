'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { field } from '@/components/action-form';
import { send } from '@/lib/api';
import { money, shortDate, weekdays } from '@/lib/format';
import type { CatalogGroup } from '@/lib/types';

const stages = ['Aluno', 'Turma', 'Responsável', 'Contrato', 'Pagamento'];
const initialData = {
  studentName: '',
  birthDate: '',
  experience: '',
  healthNotes: '',
  groupId: '',
  guardianName: '',
  cpf: '',
  phone: '',
  email: '',
  address: '',
};

export function EnrollmentForm({
  groups,
  today,
  preferred,
  family,
  student,
}: {
  groups: CatalogGroup[];
  today: string;
  preferred?: string;
  family?: string;
  student?: {
    id: string;
    name: string;
    birthDate: string;
    groupId: string;
    status: string;
  };
}) {
  const [step, setStep] = useState(0);
  const [data, setData] = useState(() =>
    student
      ? {
          ...initialData,
          studentName: student.name,
          birthDate: student.birthDate.slice(0, 10),
          groupId: student.groupId,
        }
      : initialData,
  );
  const [preview, setPreview] = useState<{ body: string; digest: string }>();
  const [receipt, setReceipt] = useState<{
    number: number;
    reservedUntil: string;
    amount: number;
    paymentDirections: string;
  }>();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const birth = data.birthDate;
  const age = birth
    ? Number(today.slice(0, 4)) -
      Number(birth.slice(0, 4)) -
      Number(birth.slice(5) > today.slice(5))
    : -1;
  const eligible = groups.filter(
    (group) =>
      (group.available > 0 ||
        (student?.groupId === group.id && student.status === 'ACTIVE')) &&
      age >= group.minAge &&
      age <= group.maxAge,
  );
  const endpoint = family ? 'portal/enrollments' : 'enrollments';

  function payload(values: typeof initialData) {
    if (!family) return values;
    const { studentName, birthDate, groupId, experience, healthNotes } = values;
    return {
      studentName,
      birthDate,
      groupId,
      experience,
      healthNotes,
      studentId: student?.id,
    };
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setFailure('');
    const inputs = new FormData(event.currentTarget);
    setBusy(true);
    try {
      if (step === 3) {
        const result = await send<NonNullable<typeof receipt>>(
          endpoint,
          'POST',
          {
            ...payload(data),
            contractDigest: preview?.digest,
            ...(!family && { password: field(inputs, 'password') }),
            signature: field(inputs, 'signature'),
            accepted: inputs.has('accepted'),
          },
        );
        setReceipt(result);
      } else {
        const next = { ...data, ...Object.fromEntries(inputs) };
        if (step === 2)
          setPreview(
            await send<NonNullable<typeof preview>>(
              endpoint + '/preview',
              'POST',
              payload(next),
            ),
          );
        setData(next);
      }
      setStep(step + 1);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <ol className="steps" aria-label="Etapas da matrícula">
        {stages.map((label, index) => (
          <li
            className={step >= index ? 'reached' : ''}
            aria-current={step === index ? 'step' : undefined}
            key={label}
          >
            {label}
          </li>
        ))}
      </ol>
      {receipt ? (
        <section className="card stack">
          <h2>Pré-matrícula nº {receipt.number} recebida</h2>
          <p>
            A reserva para {data.studentName} vai até{' '}
            {shortDate(receipt.reservedUntil)}. A escola confirma a matrícula
            após conferir o pagamento.
          </p>
          <p className="price">{money(receipt.amount)}</p>
          <p className="preserve">{receipt.paymentDirections}</p>
          <Link href={family ? '/portal' : '/entrar'} className="btn pri fit">
            {family ? 'Voltar à Área do aluno' : 'Entrar na Área do aluno'}
          </Link>
        </section>
      ) : (
        <form className="card stack" onSubmit={submit} key={step}>
          {step === 0 && (
            <div className="grid two">
              <label className="full">
                Nome completo do aluno
                <input
                  name="studentName"
                  defaultValue={data.studentName}
                  readOnly={Boolean(student)}
                  minLength={2}
                  maxLength={120}
                  required
                />
              </label>
              <label>
                Data de nascimento
                <input
                  type="date"
                  name="birthDate"
                  defaultValue={data.birthDate}
                  readOnly={Boolean(student)}
                  max={today}
                  required
                />
              </label>
              {!student && (
                <>
                  <label>
                    Experiência com ballet
                    <select name="experience" defaultValue={data.experience}>
                      <option value="">Selecione</option>
                      <option>Primeira vez</option>
                      <option>Menos de 1 ano</option>
                      <option>Mais de 1 ano</option>
                    </select>
                  </label>
                  <label className="full">
                    Condições de saúde ou alergias relevantes
                    <textarea
                      name="healthNotes"
                      defaultValue={data.healthNotes}
                      maxLength={1000}
                    />
                  </label>
                </>
              )}
            </div>
          )}
          {step === 1 && (
            <>
              <p>
                {data.studentName} tem {age} anos.
              </p>
              {eligible.length ? (
                <fieldset className="grid two">
                  <legend>Escolha a turma</legend>
                  {eligible.map((group) => (
                    <label className="option" key={group.id}>
                      <span className="row">
                        <input
                          type="radio"
                          name="groupId"
                          value={group.id}
                          defaultChecked={
                            group.id ===
                            (eligible.find(
                              (item) => item.id === (data.groupId || preferred),
                            )?.id ?? eligible[0].id)
                          }
                          required
                        />
                        <strong>{group.name}</strong>
                      </span>
                      <span className="small muted">
                        {group.room} ·{' '}
                        {group.available > 0
                          ? `${group.available} vaga(s)`
                          : 'Sua vaga atual'}
                      </span>
                      {group.lessons.map((lesson) => (
                        <span
                          className="small"
                          key={`${lesson.weekday}-${lesson.startsAt}`}
                        >
                          {weekdays[lesson.weekday]} · {lesson.startsAt}–
                          {lesson.endsAt}
                        </span>
                      ))}
                    </label>
                  ))}
                </fieldset>
              ) : (
                <p className="error">
                  Não há turma com vagas para essa faixa etária. Fale com a
                  secretaria.
                </p>
              )}
            </>
          )}
          {step === 2 && family && (
            <p>
              O contrato será emitido em nome de <strong>{family}</strong>,
              usando os dados da sua conta.
            </p>
          )}
          {step === 2 && !family && (
            <div className="grid two">
              <label className="full">
                Nome do responsável financeiro
                <input
                  name="guardianName"
                  defaultValue={data.guardianName}
                  maxLength={120}
                  minLength={2}
                  required
                />
              </label>
              <label>
                CPF
                <input
                  name="cpf"
                  defaultValue={data.cpf}
                  inputMode="numeric"
                  placeholder="000.000.000-00"
                  maxLength={18}
                  required
                />
              </label>
              <label>
                WhatsApp
                <input
                  name="phone"
                  defaultValue={data.phone}
                  type="tel"
                  maxLength={22}
                  required
                />
              </label>
              <label>
                E-mail
                <input
                  name="email"
                  defaultValue={data.email}
                  type="email"
                  maxLength={254}
                  required
                />
              </label>
              <label>
                Endereço
                <input
                  name="address"
                  defaultValue={data.address}
                  maxLength={240}
                />
              </label>
            </div>
          )}
          {step === 3 && (
            <>
              <h2>Leia e assine o contrato</h2>
              <div className="contract preserve" tabIndex={0}>
                {preview?.body}
              </div>
              <label className="check">
                <input type="checkbox" name="accepted" required />
                Li e aceito o contrato apresentado.
              </label>
              <label>
                Nome completo do responsável para assinatura
                <input name="signature" maxLength={120} required />
              </label>
              {!family && (
                <label>
                  Senha para a Área do aluno
                  <input
                    type="password"
                    name="password"
                    autoComplete="new-password"
                    minLength={12}
                    maxLength={128}
                    required
                  />
                  <span className="small muted">
                    Use pelo menos 12 caracteres.
                  </span>
                </label>
              )}
            </>
          )}
          {failure && (
            <p className="error" role="alert">
              {failure}
            </p>
          )}
          <div className="row">
            {step > 0 && (
              <button
                className="btn"
                type="button"
                disabled={busy}
                onClick={() => {
                  setFailure('');
                  setStep(step - 1);
                }}
              >
                Voltar
              </button>
            )}
            <button
              className="btn pri"
              disabled={busy || (step === 1 && !eligible.length)}
            >
              {busy
                ? 'Aguarde…'
                : step === 3
                  ? 'Assinar e enviar'
                  : 'Continuar'}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
