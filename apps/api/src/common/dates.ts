import { BadRequestException } from '@nestjs/common';

const dateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function readDate(value: string) {
  const date = new Date(value + 'T00:00:00.000Z');
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(+date) ||
    dateKey(date) !== value
  ) {
    throw new BadRequestException('Informe uma data válida.');
  }
  return date;
}

export function today() {
  return readDate(dateFormat.format(new Date()));
}

export function addDays(date: Date, days: number) {
  return new Date(+date + days * 86_400_000);
}

export function ageOn(birthDate: Date, date: Date) {
  const birthdayPending = dateKey(birthDate).slice(5) > dateKey(date).slice(5);
  return (
    date.getUTCFullYear() - birthDate.getUTCFullYear() - Number(birthdayPending)
  );
}
