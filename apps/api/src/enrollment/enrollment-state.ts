import type { Prisma } from '../generated/prisma/client';

export function pendingReservation(date: Date): Prisma.EnrollmentWhereInput {
  return {
    status: 'PENDING',
    OR: [
      { reservedUntil: { gte: date } },
      { charges: { some: { kind: 'ENROLLMENT', payment: { isNot: null } } } },
    ],
  };
}

export function seatSelection(date: Date) {
  return {
    students: { where: { status: 'ACTIVE' as const }, select: { id: true } },
    enrollments: {
      where: pendingReservation(date),
      select: { studentId: true },
    },
  };
}

export function seatsUsed(
  group: {
    students: { id: string }[];
    enrollments: { studentId: string }[];
  },
  exclude?: string,
) {
  const ids = new Set([
    ...group.students.map(({ id }) => id),
    ...group.enrollments.map(({ studentId }) => studentId),
  ]);
  if (exclude) ids.delete(exclude);
  return ids.size;
}

export async function refreshStudentState(
  tx: Prisma.TransactionClient,
  id: string,
  date: Date,
) {
  const [active, pending] = await Promise.all([
    tx.enrollment.findFirst({
      where: { studentId: id, status: { in: ['APPROVED', 'CANCELLED'] } },
      orderBy: [{ schoolYear: 'desc' }, { number: 'desc' }],
    }),
    tx.enrollment.findFirst({
      where: { studentId: id, ...pendingReservation(date) },
      orderBy: { number: 'desc' },
    }),
  ]);
  await tx.student.update({
    where: { id },
    data:
      active?.status === 'APPROVED'
        ? { status: 'ACTIVE' }
        : pending
          ? { status: 'PENDING', groupId: pending.groupId }
          : { status: 'INACTIVE' },
  });
}
