import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { digest, hashPassword } from '../auth/password';
import { addDays, ageOn, dateKey, readDate, today } from '../common/dates';
import { PrismaService } from '../database/prisma.service';
import { serializable } from '../database/transaction';
import { Prisma } from '../generated/prisma/client';
import type {
  EnrollmentDto,
  FamilyEnrollmentDto,
  FamilyPreviewDto,
  PreviewDto,
  SettingsDto,
} from './enrollment.dto';
import {
  pendingReservation,
  refreshStudentState,
  seatSelection,
  seatsUsed,
} from './enrollment-state';

const money = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});
const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function normalizeCpf(value: string) {
  const cpf = value.replace(/\D/g, '');
  if (cpf.length !== 11 || /^(\d)\1+$/.test(cpf))
    throw new BadRequestException('CPF inválido.');
  for (const size of [9, 10]) {
    const total = [...cpf.slice(0, size)].reduce(
      (sum, digit, index) => sum + Number(digit) * (size + 1 - index),
      0,
    );
    if (((total * 10) % 11) % 10 !== Number(cpf[size]))
      throw new BadRequestException('CPF inválido.');
  }
  return cpf;
}

@Injectable()
export class EnrollmentService {
  constructor(private readonly db: PrismaService) {}

  async catalog() {
    const date = today();
    const [settings, groups] = await Promise.all([
      this.db.schoolSettings.findUnique({
        where: { id: 1 },
        omit: { contractTerms: true, paymentDirections: true },
      }),
      this.db.classGroup.findMany({
        orderBy: { minAge: 'asc' },
        include: {
          lessons: { orderBy: [{ weekday: 'asc' }, { startsAt: 'asc' }] },
          ...seatSelection(date),
        },
      }),
    ]);
    return {
      settings,
      today: dateKey(date),
      groups: groups.map(({ students, enrollments, ...group }) => ({
        ...group,
        available: Math.max(
          0,
          group.capacity - seatsUsed({ students, enrollments }),
        ),
      })),
    };
  }

  private async prepare(
    db: Prisma.TransactionClient,
    input: FamilyPreviewDto,
    date: Date,
    familyId?: string,
  ) {
    const family = familyId
      ? await db.family.findUnique({
          where: { id: familyId },
          include: { user: { select: { email: true } } },
        })
      : null;
    if (familyId && !family)
      throw new NotFoundException('Família não encontrada.');
    if (input.studentId && !family)
      throw new BadRequestException(
        'Entre na Área do aluno para fazer a rematrícula.',
      );
    const publicInput = input as PreviewDto;
    const guardianName = family?.name ?? publicInput.guardianName.trim();
    const phone = family?.phone ?? publicInput.phone.replace(/\D/g, '');
    const cpf = family?.cpf ?? normalizeCpf(publicInput.cpf);
    const email = family?.user.email ?? publicInput.email.trim().toLowerCase();
    const address = family?.address ?? publicInput.address?.trim() ?? '';
    const requestedBirth = readDate(input.birthDate);
    const student =
      family && input.studentId
        ? await db.student.findFirst({
            where: { id: input.studentId, familyId: family.id },
          })
        : null;
    if (input.studentId && !student)
      throw new NotFoundException('Aluno não encontrado nessa família.');
    const studentName = student?.name ?? input.studentName.trim();
    const birthDate = student?.birthDate ?? requestedBirth;
    if (
      guardianName.length < 2 ||
      studentName.length < 2 ||
      phone.length < 10 ||
      phone.length > 15
    ) {
      throw new BadRequestException(
        'Confira os nomes e o telefone do responsável.',
      );
    }
    const [settings, group, existing] = await Promise.all([
      db.schoolSettings.findUnique({ where: { id: 1 } }),
      db.classGroup.findUnique({
        where: { id: input.groupId },
        include: {
          lessons: { orderBy: [{ weekday: 'asc' }, { startsAt: 'asc' }] },
          ...seatSelection(date),
        },
      }),
      family
        ? null
        : db.user.findFirst({
            where: { OR: [{ email }, { family: { cpf } }] },
            select: { id: true },
          }),
    ]);
    if (!settings?.enrollmentOpen || !settings.contractTerms.trim()) {
      throw new ServiceUnavailableException(
        'As matrículas online estão fechadas.',
      );
    }
    if (existing)
      throw new ConflictException(
        'Já existe cadastro com esses dados. Entre na Área do aluno para incluir outro aluno ou fazer a rematrícula.',
      );
    if (!group) throw new NotFoundException('Turma não encontrada.');
    if (
      family &&
      !student &&
      (await db.student.findFirst({
        where: {
          familyId: family.id,
          name: studentName,
          birthDate,
        },
        select: { id: true },
      }))
    )
      throw new ConflictException(
        'Este aluno já está na família. Selecione o cadastro dele para fazer a rematrícula.',
      );
    if (
      student &&
      (await db.enrollment.findFirst({
        where: {
          studentId: student.id,
          OR: [
            pendingReservation(date),
            { status: 'APPROVED', schoolYear: { gte: settings.year } },
          ],
        },
        select: { id: true },
      }))
    )
      throw new ConflictException(
        'Este aluno já tem matrícula para o período ou um pedido em andamento.',
      );
    if (seatsUsed(group, student?.id) >= group.capacity)
      throw new ConflictException('Esta turma está sem vagas.');
    const age = ageOn(birthDate, date);
    if (age < group.minAge || age > group.maxAge)
      throw new BadRequestException('A idade está fora da faixa desta turma.');
    const reservedUntil = addDays(date, 3);
    const installments = Array.from(
      { length: settings.lastMonth - settings.firstMonth + 1 },
      (_, index) =>
        new Date(
          Date.UTC(
            settings.year,
            settings.firstMonth - 1 + index,
            settings.dueDay,
          ),
        ),
    ).filter((dueDate) => dueDate >= date);
    const schedule = group.lessons
      .map(
        (lesson) =>
          `${weekdays[lesson.weekday]} ${lesson.startsAt}–${lesson.endsAt}`,
      )
      .join(' · ');
    const body = [
      `CONTRATO DE AULAS DE BALLET · ${settings.year}`,
      `Bispo Ballet · Praça da Bandeira · Além Paraíba/MG`,
      `Responsável: ${guardianName} · CPF ${cpf} · ${email} · ${phone}${address ? ' · ' + address : ''}`,
      `Aluno: ${studentName} · nascimento ${dateKey(birthDate)}`,
      `Turma: ${group.name} · ${group.room} · ${schedule}`,
      `Matrícula: ${money.format(settings.enrollmentFee / 100)} · reserva até ${dateKey(reservedUntil)}`,
      `Mensalidades: ${installments.length} de ${money.format(settings.tuition / 100)} · ${money.format((settings.tuition - settings.discount) / 100)} no prazo`,
      `Vencimentos: ${installments.map(dateKey).join(', ') || 'sem parcelas neste período'}`,
      `Multa: ${settings.finePercent}% · Juros ao mês: ${settings.interestPercent}%`,
      settings.paymentDirections,
      settings.contractTerms,
    ].join('\n\n');
    return {
      body,
      settings,
      installments,
      reservedUntil,
      guardianName,
      studentName,
      cpf,
      email,
      phone,
      address,
      birthDate,
      family,
      student,
    };
  }

  async preview(input: PreviewDto | FamilyPreviewDto, familyId?: string) {
    const { body } = await this.prepare(this.db, input, today(), familyId);
    return { body, digest: digest(body) };
  }

  async create(input: EnrollmentDto | FamilyEnrollmentDto, familyId?: string) {
    const passwordHash = familyId
      ? null
      : await hashPassword((input as EnrollmentDto).password);
    try {
      return await serializable(this.db, async (tx) => {
        const prepared = await this.prepare(tx, input, today(), familyId);
        const { body, settings, installments, reservedUntil } = prepared;
        if (digest(body) !== input.contractDigest)
          throw new ConflictException(
            'O contrato mudou. Volte e leia a versão atual.',
          );
        if (
          input.signature.trim().toLocaleLowerCase('pt-BR') !==
          prepared.guardianName.toLocaleLowerCase('pt-BR')
        ) {
          throw new BadRequestException(
            'Digite o nome completo do responsável para assinar.',
          );
        }
        const family =
          prepared.family ??
          (await tx.family.create({
            data: {
              name: prepared.guardianName,
              cpf: prepared.cpf,
              phone: prepared.phone,
              address: prepared.address,
              user: {
                create: {
                  email: prepared.email,
                  passwordHash: passwordHash!,
                  role: 'FAMILY',
                },
              },
            },
          }));
        const enrollment = await tx.enrollment.create({
          data: {
            student: prepared.student
              ? { connect: { id: prepared.student.id } }
              : {
                  create: {
                    name: prepared.studentName,
                    birthDate: prepared.birthDate,
                    groupId: input.groupId,
                    familyId: family.id,
                    experience: input.experience?.trim(),
                    healthNotes: input.healthNotes?.trim(),
                  },
                },
            group: { connect: { id: input.groupId } },
            schoolYear: settings.year,
            reservedUntil,
            contract: {
              create: {
                body,
                signedBy: prepared.guardianName,
                digest: input.contractDigest,
              },
            },
          },
        });
        if (prepared.student && prepared.student.status !== 'ACTIVE') {
          await tx.student.update({
            where: { id: prepared.student.id },
            data: { status: 'PENDING', groupId: input.groupId },
          });
        }
        await tx.charge.createMany({
          data: [
            {
              studentId: enrollment.studentId,
              enrollmentId: enrollment.id,
              kind: 'ENROLLMENT',
              amount: settings.enrollmentFee,
              dueDate: reservedUntil,
            },
            ...installments.map((dueDate) => ({
              studentId: enrollment.studentId,
              enrollmentId: enrollment.id,
              kind: 'TUITION' as const,
              dueDate,
              amount: settings.tuition,
              discount: settings.discount,
              finePercent: settings.finePercent,
              interestPercent: settings.interestPercent,
            })),
          ],
        });
        return {
          number: enrollment.number,
          reservedUntil,
          amount: settings.enrollmentFee,
          paymentDirections: settings.paymentDirections,
        };
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Já existe cadastro com esses dados.');
      }
      throw error;
    }
  }

  async list() {
    const date = today();
    return serializable(this.db, async (tx) => {
      const expired = await tx.enrollment.findMany({
        where: {
          status: 'PENDING',
          reservedUntil: { lt: date },
          charges: {
            none: { kind: 'ENROLLMENT', payment: { isNot: null } },
          },
        },
        select: { id: true, studentId: true },
      });
      if (expired.length) {
        await tx.enrollment.updateMany({
          where: { id: { in: expired.map((item) => item.id) } },
          data: { status: 'EXPIRED' },
        });
        for (const studentId of new Set(
          expired.map((item) => item.studentId),
        )) {
          await refreshStudentState(tx, studentId, date);
        }
        await tx.charge.updateMany({
          where: {
            enrollmentId: { in: expired.map((item) => item.id) },
            payment: null,
          },
          data: { cancelledAt: new Date() },
        });
      }
      return tx.enrollment.findMany({
        orderBy: { number: 'desc' },
        include: {
          student: { include: { group: true, family: true } },
          group: { select: { name: true } },
          charges: {
            where: { kind: 'ENROLLMENT' },
            include: { payment: true },
          },
        },
      });
    });
  }

  async decide(id: string, approved: boolean) {
    return serializable(this.db, async (tx) => {
      const enrollment = await tx.enrollment.findUnique({
        where: { id },
        include: {
          charges: {
            where: { kind: 'ENROLLMENT' },
            include: { payment: true },
          },
        },
      });
      if (!enrollment) throw new NotFoundException('Matrícula não encontrada.');
      if (enrollment.status !== 'PENDING')
        throw new ConflictException('A matrícula já foi processada.');
      const fee = enrollment.charges[0];
      if (approved && fee?.amount && !fee.payment)
        throw new ConflictException(
          'Registre o pagamento da matrícula antes de confirmar.',
        );
      if (approved && enrollment.reservedUntil < today() && !fee?.payment)
        throw new ConflictException('A reserva venceu.');
      if (!approved)
        await tx.charge.updateMany({
          where: { enrollmentId: id, payment: null },
          data: { cancelledAt: new Date() },
        });
      const result = await tx.enrollment.update({
        where: { id },
        data: { status: approved ? 'APPROVED' : 'REJECTED' },
      });
      if (approved) {
        await tx.student.update({
          where: { id: enrollment.studentId },
          data: { status: 'ACTIVE', groupId: enrollment.groupId },
        });
      } else {
        await refreshStudentState(tx, enrollment.studentId, today());
      }
      return result;
    });
  }

  cancel(
    id: string,
    effectiveDate: string,
    reasonInput: string,
    actorId: string,
  ) {
    const endedOn = readDate(effectiveDate);
    const date = today();
    const reason = reasonInput.trim();
    if (endedOn > date || reason.length < 5)
      throw new BadRequestException(
        'Informe uma data até hoje e o motivo do cancelamento.',
      );
    return serializable(this.db, async (tx) => {
      const enrollment = await tx.enrollment.findUnique({ where: { id } });
      if (!enrollment) throw new NotFoundException('Matrícula não encontrada.');
      if (enrollment.status !== 'APPROVED')
        throw new ConflictException(
          'Somente uma matrícula confirmada pode ser cancelada.',
        );
      const charges = await tx.charge.findMany({
        where: {
          enrollmentId: id,
          kind: 'TUITION',
          dueDate: { gte: endedOn },
          payment: null,
          cancelledAt: null,
        },
        select: { id: true },
      });
      if (charges.length) {
        await tx.charge.updateMany({
          where: { id: { in: charges.map((charge) => charge.id) } },
          data: { cancelledAt: new Date() },
        });
      }
      const updated = await tx.enrollment.update({
        where: { id },
        data: { status: 'CANCELLED', endedOn, endReason: reason },
      });
      await refreshStudentState(tx, enrollment.studentId, date);
      await tx.auditEvent.create({
        data: {
          actorId,
          action: 'ENROLLMENT_CANCELLED',
          subjectId: id,
          reason,
          details: {
            effectiveDate,
            cancelledChargeIds: charges.map((charge) => charge.id),
          },
        },
      });
      return updated;
    });
  }

  async saveSettings(input: SettingsDto) {
    if (input.discount > input.tuition || input.firstMonth > input.lastMonth) {
      throw new BadRequestException(
        'Confira o desconto e o período das mensalidades.',
      );
    }
    if (
      input.enrollmentOpen &&
      (!input.contractTerms.trim() ||
        !input.paymentDirections.trim() ||
        input.year < today().getUTCFullYear())
    ) {
      throw new BadRequestException(
        'Para abrir matrículas, configure o ano, o contrato e as instruções de pagamento.',
      );
    }
    return this.db.schoolSettings.upsert({
      where: { id: 1 },
      create: input,
      update: input,
    });
  }
}
