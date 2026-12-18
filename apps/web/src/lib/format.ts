const brl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export const money = (amount: number) => brl.format(amount / 100);
export const shortDate = (value: string) =>
  value.slice(0, 10).split('-').reverse().join('/');
export const localDate = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
export const weekdays = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
];
export const statusNames: Record<string, string> = {
  PENDING: 'Pendente',
  ACTIVE: 'Ativo',
  INACTIVE: 'Inativo',
  APPROVED: 'Confirmada',
  REJECTED: 'Recusada',
  EXPIRED: 'Reserva vencida',
  PAID: 'Pago',
  CANCELLED: 'Cancelada',
  DUE: 'Vence hoje',
  OVERDUE: 'Em atraso',
  OPEN: 'A vencer',
};
export const criteria = [
  ['technique', 'Técnica'],
  ['posture', 'Postura'],
  ['musicality', 'Musicalidade'],
  ['expression', 'Expressão'],
  ['discipline', 'Disciplina'],
] as const;
