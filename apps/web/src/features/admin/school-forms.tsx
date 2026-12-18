'use client';

import { useState } from 'react';
import {
  ActionForm,
  cents,
  field,
  numberField,
} from '@/components/action-form';
import { criteria, weekdays } from '@/lib/format';
import type {
  Assessment,
  Group,
  Lesson,
  Notice,
  Person,
  Settings,
  Student,
} from '@/lib/types';

export function EnrollmentDecision({
  id,
  approved,
}: {
  id: string;
  approved: boolean;
}) {
  return (
    <ActionForm
      path={`admin/enrollments/${id}/decision`}
      method="PATCH"
      label={approved ? 'Confirmar matrícula' : 'Recusar'}
      confirm={
        approved
          ? undefined
          : 'Recusar esta matrícula e cancelar as cobranças em aberto?'
      }
      payload={() => ({ approved })}
    />
  );
}

export function CancelEnrollmentForm({
  id,
  today,
}: {
  id: string;
  today: string;
}) {
  return (
    <ActionForm
      path={`admin/enrollments/${id}/cancellation`}
      method="PATCH"
      label="Confirmar cancelamento"
      confirm="Cancelar a matrícula e as mensalidades em aberto com vencimento a partir da data informada?"
      payload={(data) => ({
        effectiveDate: field(data, 'effectiveDate'),
        reason: field(data, 'reason'),
      })}
    >
      <label>
        Data efetiva
        <input
          type="date"
          name="effectiveDate"
          defaultValue={today}
          max={today}
          required
        />
      </label>
      <label>
        Motivo do cancelamento
        <textarea name="reason" minLength={5} maxLength={500} required />
      </label>
    </ActionForm>
  );
}

export function StudentForm({
  student,
  groups,
}: {
  student: Student;
  groups: Group[];
}) {
  return (
    <ActionForm
      path={`admin/students/${student.id}`}
      method="PATCH"
      payload={(data) => ({
        name: field(data, 'name'),
        groupId: field(data, 'groupId'),
        healthNotes: field(data, 'healthNotes'),
      })}
    >
      <div className="grid three">
        <label>
          Nome
          <input
            name="name"
            defaultValue={student.name}
            minLength={2}
            maxLength={120}
            required
          />
        </label>
        <label>
          Turma
          <select name="groupId" defaultValue={student.groupId}>
            {groups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
              </option>
            ))}
          </select>
        </label>
        <label className="full">
          Observações de saúde
          <textarea
            name="healthNotes"
            defaultValue={student.healthNotes}
            maxLength={1000}
          />
        </label>
      </div>
    </ActionForm>
  );
}

export function GroupForm({ group }: { group?: Group }) {
  const [lessons, setLessons] = useState<(Lesson & { key: number })[]>(
    (group?.lessons ?? [{ weekday: 1, startsAt: '', endsAt: '' }]).map(
      (lesson, index) => ({ ...lesson, key: index }),
    ),
  );
  const [nextKey, setNextKey] = useState(lessons.length);

  return (
    <ActionForm
      path={group ? `admin/groups/${group.id}` : 'admin/groups'}
      method={group ? 'PUT' : 'POST'}
      clear={!group}
      payload={(data) => ({
        name: field(data, 'name'),
        room: field(data, 'room'),
        description: field(data, 'description'),
        minAge: numberField(data, 'minAge'),
        maxAge: numberField(data, 'maxAge'),
        capacity: numberField(data, 'capacity'),
        lessons: lessons.map(({ key }) => ({
          weekday: numberField(data, `weekday-${key}`),
          startsAt: field(data, `start-${key}`),
          endsAt: field(data, `end-${key}`),
        })),
      })}
    >
      <div className="grid three">
        <label>
          Nome
          <input
            name="name"
            defaultValue={group?.name}
            minLength={2}
            maxLength={80}
            required
          />
        </label>
        <label>
          Sala
          <input
            name="room"
            defaultValue={group?.room}
            maxLength={80}
            required
          />
        </label>
        <label>
          Capacidade
          <input
            type="number"
            name="capacity"
            min="1"
            max="200"
            defaultValue={group?.capacity ?? 12}
            required
          />
        </label>
        <label>
          Idade mínima
          <input
            type="number"
            name="minAge"
            min="0"
            max="120"
            defaultValue={group?.minAge ?? 3}
            required
          />
        </label>
        <label>
          Idade máxima
          <input
            type="number"
            name="maxAge"
            min="0"
            max="120"
            defaultValue={group?.maxAge ?? 120}
            required
          />
        </label>
        <label className="full">
          Descrição
          <textarea
            name="description"
            defaultValue={group?.description}
            maxLength={1000}
          />
        </label>
      </div>
      <fieldset className="stack compact">
        <legend>Horários</legend>
        {lessons.map((lesson) => (
          <div className="lesson-fields" key={lesson.key}>
            <label>
              Dia
              <select
                name={`weekday-${lesson.key}`}
                defaultValue={lesson.weekday}
              >
                {weekdays.map((day, index) => (
                  <option key={day} value={index}>
                    {day}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Início
              <input
                type="time"
                name={`start-${lesson.key}`}
                defaultValue={lesson.startsAt}
                required
              />
            </label>
            <label>
              Fim
              <input
                type="time"
                name={`end-${lesson.key}`}
                defaultValue={lesson.endsAt}
                required
              />
            </label>
            {lessons.length > 1 && (
              <button
                className="btn sm"
                type="button"
                onClick={() =>
                  setLessons(lessons.filter((item) => item.key !== lesson.key))
                }
              >
                Remover horário
              </button>
            )}
          </div>
        ))}
        <button
          className="btn sm fit"
          type="button"
          disabled={lessons.length >= 28}
          onClick={() => {
            setLessons([
              ...lessons,
              { key: nextKey, weekday: 1, startsAt: '', endsAt: '' },
            ]);
            setNextKey(nextKey + 1);
          }}
        >
          Adicionar horário
        </button>
      </fieldset>
    </ActionForm>
  );
}

export function AttendanceForm({
  groupId,
  date,
  students,
}: {
  groupId: string;
  date: string;
  students: (Person & { present: boolean })[];
}) {
  const [present, setPresent] = useState<Record<string, boolean>>(
    Object.fromEntries(
      students.map((student) => [student.id, student.present]),
    ),
  );

  return (
    <ActionForm
      path="admin/attendance"
      method="PUT"
      label="Salvar chamada"
      payload={() => ({
        groupId,
        date,
        marks: students.map((student) => ({
          studentId: student.id,
          present: Boolean(present[student.id]),
        })),
      })}
    >
      <button
        className="btn sm fit"
        type="button"
        onClick={() => {
          const markAll = students.some((student) => !present[student.id]);
          setPresent(
            Object.fromEntries(
              students.map((student) => [student.id, markAll]),
            ),
          );
        }}
      >
        Alternar todas as presenças
      </button>
      {students.map((student) => (
        <label className="check" key={student.id}>
          <input
            type="checkbox"
            checked={Boolean(present[student.id])}
            onChange={(event) => {
              const checked = event.target.checked;
              setPresent((current) => ({ ...current, [student.id]: checked }));
            }}
          />
          {student.name}
        </label>
      ))}
    </ActionForm>
  );
}

export function EvaluationForm({
  students,
  year,
  evaluation,
}: {
  students: Person[];
  year: number;
  evaluation?: Assessment;
}) {
  return (
    <ActionForm
      path="admin/evaluations"
      method="PUT"
      payload={(data) => ({
        studentId: field(data, 'studentId'),
        year: numberField(data, 'year'),
        term: numberField(data, 'term'),
        comment: field(data, 'comment'),
        ...Object.fromEntries(
          criteria.map(([key]) => [key, numberField(data, key)]),
        ),
      })}
    >
      <div className="grid three">
        <label>
          Aluno
          <select
            name="studentId"
            defaultValue={evaluation?.studentId}
            required
          >
            {students.map((student) => (
              <option key={student.id} value={student.id}>
                {student.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ano
          <input
            type="number"
            name="year"
            defaultValue={evaluation?.year ?? year}
            min="2020"
            max="2100"
            required
          />
        </label>
        <label>
          Trimestre
          <select name="term" defaultValue={evaluation?.term ?? 1}>
            {[1, 2, 3, 4].map((term) => (
              <option key={term} value={term}>
                {term}º trimestre
              </option>
            ))}
          </select>
        </label>
        {criteria.map(([key, title]) => (
          <label key={key}>
            {title} (1 a 5)
            <input
              type="number"
              min="1"
              max="5"
              name={key}
              defaultValue={evaluation?.[key] ?? 3}
              required
            />
          </label>
        ))}
        <label className="full">
          Comentários
          <textarea
            name="comment"
            defaultValue={evaluation?.comment}
            maxLength={3000}
          />
        </label>
      </div>
    </ActionForm>
  );
}

export function NoticeForm({ notice }: { notice?: Notice }) {
  return (
    <ActionForm
      path={notice ? `admin/notices/${notice.id}` : 'admin/notices'}
      method={notice ? 'PATCH' : 'POST'}
      label={notice ? 'Salvar aviso' : 'Publicar aviso'}
      clear={!notice}
      payload={(data) => ({
        title: field(data, 'title'),
        body: field(data, 'body'),
      })}
    >
      <label>
        Título
        <input
          name="title"
          defaultValue={notice?.title}
          minLength={2}
          maxLength={160}
          required
        />
      </label>
      <label>
        Mensagem
        <textarea
          name="body"
          defaultValue={notice?.body}
          minLength={2}
          maxLength={5000}
          required
        />
      </label>
    </ActionForm>
  );
}

export function RemoveButton({
  path,
  label,
  confirm,
}: {
  path: string;
  label: string;
  confirm: string;
}) {
  return (
    <ActionForm path={path} method="DELETE" label={label} confirm={confirm} />
  );
}

export function PhotoForm({
  students,
  today,
}: {
  students: Person[];
  today: string;
}) {
  return (
    <ActionForm
      path="admin/photos"
      label="Publicar foto"
      clear
      payload={(data) => {
        const recipients = data.getAll('student');
        if (!recipients.length)
          throw new Error('Selecione pelo menos um aluno.');
        data.delete('student');
        data.set('studentIds', recipients.join(','));
        return data;
      }}
    >
      <label>
        Foto JPEG, PNG ou WebP de até 5 MB
        <input
          type="file"
          name="file"
          accept="image/jpeg,image/png,image/webp"
          required
        />
      </label>
      <div className="grid two">
        <label>
          Data
          <input type="date" name="date" defaultValue={today} required />
        </label>
        <label>
          Legenda
          <input name="caption" maxLength={500} />
        </label>
      </div>
      <fieldset>
        <legend>Famílias que receberão a foto</legend>
        <div className="checks grid three">
          {students.map((student) => (
            <label className="check" key={student.id}>
              <input type="checkbox" value={student.id} name="student" />
              {student.name}
            </label>
          ))}
        </div>
      </fieldset>
    </ActionForm>
  );
}

export function SettingsForm({ settings }: { settings: Settings }) {
  return (
    <ActionForm
      path="admin/settings"
      method="PATCH"
      payload={(data) => ({
        year: numberField(data, 'year'),
        enrollmentOpen: data.has('enrollmentOpen'),
        enrollmentFee: cents(data, 'enrollmentFee'),
        tuition: cents(data, 'tuition'),
        discount: cents(data, 'discount'),
        dueDay: numberField(data, 'dueDay'),
        finePercent: numberField(data, 'finePercent'),
        interestPercent: numberField(data, 'interestPercent'),
        firstMonth: numberField(data, 'firstMonth'),
        lastMonth: numberField(data, 'lastMonth'),
        paymentDirections: field(data, 'paymentDirections'),
        contractTerms: field(data, 'contractTerms'),
      })}
    >
      <label className="check">
        <input
          type="checkbox"
          name="enrollmentOpen"
          defaultChecked={settings.enrollmentOpen}
        />
        Abrir matrículas online
      </label>
      <div className="grid three">
        <label>
          Ano letivo
          <input
            type="number"
            name="year"
            min="2020"
            max="2100"
            defaultValue={settings.year}
            required
          />
        </label>
        <label>
          Matrícula (R$)
          <input
            type="number"
            name="enrollmentFee"
            min="0"
            step="0.01"
            defaultValue={settings.enrollmentFee / 100}
            required
          />
        </label>
        <label>
          Mensalidade (R$)
          <input
            type="number"
            name="tuition"
            min="0"
            step="0.01"
            defaultValue={settings.tuition / 100}
            required
          />
        </label>
        <label>
          Desconto no prazo (R$)
          <input
            type="number"
            name="discount"
            min="0"
            step="0.01"
            defaultValue={settings.discount / 100}
            required
          />
        </label>
        <label>
          Dia do vencimento
          <input
            type="number"
            name="dueDay"
            min="1"
            max="28"
            defaultValue={settings.dueDay}
            required
          />
        </label>
        <label>
          Multa (%)
          <input
            type="number"
            name="finePercent"
            min="0"
            max="100"
            defaultValue={settings.finePercent}
            required
          />
        </label>
        <label>
          Juros ao mês (%)
          <input
            type="number"
            name="interestPercent"
            min="0"
            max="100"
            defaultValue={settings.interestPercent}
            required
          />
        </label>
        <label>
          Primeiro mês
          <input
            type="number"
            name="firstMonth"
            min="1"
            max="12"
            defaultValue={settings.firstMonth}
            required
          />
        </label>
        <label>
          Último mês
          <input
            type="number"
            name="lastMonth"
            min="1"
            max="12"
            defaultValue={settings.lastMonth}
            required
          />
        </label>
      </div>
      <label>
        Instruções de pagamento
        <textarea
          name="paymentDirections"
          defaultValue={settings.paymentDirections}
          maxLength={2000}
        />
      </label>
      <label>
        Cláusulas do contrato
        <textarea
          className="contract-terms"
          name="contractTerms"
          defaultValue={settings.contractTerms}
          maxLength={30000}
        />
      </label>
    </ActionForm>
  );
}
