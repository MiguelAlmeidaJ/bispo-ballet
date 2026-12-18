import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { readDate, today } from '../common/dates';
import { PrismaService } from '../database/prisma.service';
import { serializable } from '../database/transaction';
import type {
  Charge,
  ChargePayment,
  Direction,
} from '../generated/prisma/client';

interface EntryInput {
  direction: Direction;
  description: string;
  category: string;
  amount: number;
  dueDate: string;
  competence: string;
}

function entryData(input: EntryInput) {
  const description = input.description.trim();
  const category = input.category.trim();
  if (!description || !category)
    throw new BadRequestException('Informe descrição e categoria.');
  return {
    ...input,
    description,
    category,
    dueDate: readDate(input.dueDate),
    competence: readDate(input.competence),
  };
}

export function chargeSummary<
  T extends Charge & { payment: ChargePayment | null },
>(charge: T, date: Date) {
  const daysLate = Math.max(0, (+date - +charge.dueDate) / 86_400_000);
  const fine = daysLate
    ? Math.round((charge.amount * charge.finePercent) / 100)
    : 0;
  const interest = Math.round(
    (charge.amount * charge.interestPercent * daysLate) / 3000,
  );
  const currentAmount =
    charge.payment?.amount ??
    (daysLate
      ? charge.amount + fine + interest
      : charge.amount - charge.discount);
  return {
    ...charge,
    currentAmount,
    daysLate,
    status: charge.payment
      ? 'PAID'
      : charge.cancelledAt
        ? 'CANCELLED'
        : daysLate
          ? 'OVERDUE'
          : +date === +charge.dueDate
            ? 'DUE'
            : 'OPEN',
  };
}

@Injectable()
export class FinanceService {
  constructor(private readonly db: PrismaService) {}

  async overview() {
    const date = today();
    const [charges, accounts, entries] = await this.db.$transaction(
      [
        this.db.charge.findMany({
          where: {
            OR: [
              { cancelledAt: { not: null } },
              { payment: { isNot: null } },
              {
                kind: 'TUITION',
                enrollment: { status: { in: ['APPROVED', 'CANCELLED'] } },
              },
              {
                kind: 'ENROLLMENT',
                enrollment: { status: 'PENDING', reservedUntil: { gte: date } },
              },
              { kind: 'ENROLLMENT', enrollment: { status: 'APPROVED' } },
            ],
          },
          include: {
            payment: true,
            student: {
              select: {
                name: true,
                family: { select: { name: true, phone: true } },
              },
            },
          },
          orderBy: { dueDate: 'asc' },
        }),
        this.db.account.findMany({ orderBy: { name: 'asc' } }),
        this.db.ledgerEntry.findMany({ orderBy: { dueDate: 'asc' } }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
    return {
      charges: charges.map((item) => chargeSummary(item, date)),
      accounts,
      entries,
    };
  }

  payCharge(
    id: string,
    data: { date: string; accountId: string; method: string; amount?: number },
  ) {
    const date = readDate(data.date);
    return serializable(this.db, async (tx) => {
      const actualToday = today();
      if (date > actualToday)
        throw new BadRequestException(
          'A data do pagamento não pode estar no futuro.',
        );
      const charge = await tx.charge.findUnique({
        where: { id },
        include: { payment: true, enrollment: true },
      });
      if (!charge) throw new NotFoundException('Cobrança não encontrada.');
      if (charge.payment)
        throw new ConflictException('Já existe pagamento para esta cobrança.');
      if (
        charge.cancelledAt ||
        (!['APPROVED', 'CANCELLED'].includes(charge.enrollment.status) &&
          !(
            charge.kind === 'ENROLLMENT' &&
            charge.enrollment.status === 'PENDING' &&
            charge.enrollment.reservedUntil >= actualToday
          ))
      ) {
        throw new ConflictException('A cobrança está indisponível para baixa.');
      }
      const account = await tx.account.findUnique({
        where: { id: data.accountId },
      });
      if (!account) throw new NotFoundException('Conta não encontrada.');
      return tx.chargePayment.create({
        data: {
          chargeId: id,
          date,
          accountId: account.id,
          method: data.method,
          amount: data.amount ?? chargeSummary(charge, date).currentAmount,
        },
      });
    });
  }

  async addEntry(input: EntryInput) {
    return this.db.ledgerEntry.create({ data: entryData(input) });
  }

  correctEntry(id: string, input: EntryInput, reason: string, actorId: string) {
    const data = entryData(input);
    return serializable(this.db, async (tx) => {
      const entry = await tx.ledgerEntry.findUnique({ where: { id } });
      if (!entry) throw new NotFoundException('Lançamento não encontrado.');
      if (entry.settledAt)
        throw new ConflictException(
          'Estorne a baixa antes de corrigir este lançamento.',
        );
      const updated = await tx.ledgerEntry.update({ where: { id }, data });
      await tx.auditEvent.create({
        data: {
          actorId,
          action: 'ENTRY_CORRECTED',
          subjectId: id,
          reason: reason.trim(),
          details: {
            before: {
              ...entry,
              settledAt: null,
              dueDate: entry.dueDate.toISOString(),
              competence: entry.competence.toISOString(),
            },
            after: { ...input },
          },
        },
      });
      return updated;
    });
  }

  reverseEntry(id: string, reason: string, actorId: string) {
    return serializable(this.db, async (tx) => {
      const entry = await tx.ledgerEntry.findUnique({ where: { id } });
      if (!entry) throw new NotFoundException('Lançamento não encontrado.');
      if (!entry.settledAt)
        throw new ConflictException('Este lançamento está em aberto.');
      await tx.ledgerEntry.update({
        where: { id },
        data: { settledAt: null, accountId: null },
      });
      await tx.auditEvent.create({
        data: {
          actorId,
          action: 'ENTRY_REVERSED',
          subjectId: id,
          reason: reason.trim(),
          details: {
            description: entry.description,
            amount: entry.amount,
            accountId: entry.accountId,
            settledAt: entry.settledAt.toISOString(),
          },
        },
      });
      return { ok: true };
    });
  }

  reversePayment(id: string, reason: string, actorId: string) {
    return serializable(this.db, async (tx) => {
      const charge = await tx.charge.findUnique({
        where: { id },
        include: {
          payment: true,
          enrollment: { select: { status: true, endedOn: true } },
        },
      });
      if (!charge) throw new NotFoundException('Cobrança não encontrada.');
      if (!charge.payment)
        throw new ConflictException('Esta cobrança já está sem pagamento.');
      await tx.chargePayment.delete({ where: { chargeId: id } });
      if (
        charge.enrollment.status === 'REJECTED' ||
        charge.enrollment.status === 'EXPIRED' ||
        (charge.kind === 'TUITION' &&
          charge.enrollment.endedOn &&
          charge.dueDate >= charge.enrollment.endedOn)
      ) {
        await tx.charge.update({
          where: { id },
          data: { cancelledAt: new Date() },
        });
      }
      await tx.auditEvent.create({
        data: {
          actorId,
          action: 'PAYMENT_REVERSED',
          subjectId: id,
          reason: reason.trim(),
          details: {
            ...charge.payment,
            date: charge.payment.date.toISOString(),
          },
        },
      });
      return { ok: true };
    });
  }

  cancelCharge(id: string, reason: string, actorId: string) {
    return serializable(this.db, async (tx) => {
      const charge = await tx.charge.findUnique({
        where: { id },
        include: { payment: true },
      });
      if (!charge) throw new NotFoundException('Cobrança não encontrada.');
      if (charge.kind !== 'TUITION' || charge.cancelledAt || charge.payment) {
        throw new ConflictException('Cancele apenas mensalidades em aberto.');
      }
      await tx.charge.update({
        where: { id },
        data: { cancelledAt: new Date() },
      });
      await tx.auditEvent.create({
        data: {
          actorId,
          action: 'CHARGE_CANCELLED',
          subjectId: id,
          reason: reason.trim(),
          details: {
            studentId: charge.studentId,
            dueDate: charge.dueDate.toISOString(),
            amount: charge.amount,
          },
        },
      });
      return { ok: true };
    });
  }

  settleEntry(id: string, data: { date: string; accountId: string }) {
    const settledAt = readDate(data.date);
    if (settledAt > today())
      throw new BadRequestException(
        'A data da baixa não pode estar no futuro.',
      );
    return serializable(this.db, async (tx) => {
      const [entry, account] = await Promise.all([
        tx.ledgerEntry.findUnique({ where: { id } }),
        tx.account.findUnique({ where: { id: data.accountId } }),
      ]);
      if (!entry || !account)
        throw new NotFoundException('Lançamento ou conta não encontrados.');
      if (entry.settledAt)
        throw new ConflictException('O lançamento já foi baixado.');
      return tx.ledgerEntry.update({
        where: { id },
        data: { accountId: account.id, settledAt },
      });
    });
  }
}
