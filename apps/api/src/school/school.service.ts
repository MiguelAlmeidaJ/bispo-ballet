import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ageOn, readDate, today } from '../common/dates';
import { PrismaService } from '../database/prisma.service';
import { serializable } from '../database/transaction';
import { seatSelection, seatsUsed } from '../enrollment/enrollment-state';
import {
  AttendanceDto,
  EvaluationDto,
  GroupDto,
  PhotoDto,
  StudentDto,
} from './school.dto';

export const photoSummary = {
  id: true,
  date: true,
  caption: true,
  students: { select: { id: true, name: true } },
};

function photoMime(content: Buffer) {
  if (content.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])))
    return 'image/jpeg';
  if (
    content
      .subarray(0, 8)
      .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return 'image/png';
  if (
    content.toString('ascii', 0, 4) === 'RIFF' &&
    content.toString('ascii', 8, 12) === 'WEBP'
  )
    return 'image/webp';
  throw new BadRequestException('Envie uma foto JPEG, PNG ou WebP.');
}

@Injectable()
export class SchoolService {
  constructor(private readonly db: PrismaService) {}

  saveGroup(input: GroupDto, id?: string) {
    const { lessons, ...fields } = input;
    if (
      input.minAge > input.maxAge ||
      lessons.some((lesson) => lesson.startsAt >= lesson.endsAt)
    ) {
      throw new BadRequestException('Confira a faixa etária e os horários.');
    }
    const ordered = [...lessons].sort(
      (a, b) => a.weekday - b.weekday || a.startsAt.localeCompare(b.startsAt),
    );
    if (
      ordered.some(
        (lesson, index) =>
          index > 0 &&
          lesson.weekday === ordered[index - 1].weekday &&
          lesson.startsAt < ordered[index - 1].endsAt,
      )
    ) {
      throw new BadRequestException('Há horários sobrepostos nesta turma.');
    }
    const data = {
      ...fields,
      name: fields.name.trim(),
      room: fields.room.trim(),
      lessons: { create: lessons },
    };
    return serializable(this.db, async (tx) => {
      if (!id) return tx.classGroup.create({ data });
      const existing = await tx.classGroup.findUnique({
        where: { id },
        include: seatSelection(today()),
      });
      if (!existing) throw new NotFoundException('Turma não encontrada.');
      if (input.capacity < seatsUsed(existing))
        throw new ConflictException(
          'A capacidade não pode ser menor que o número de vagas ocupadas.',
        );
      return tx.classGroup.update({
        where: { id },
        data: { ...data, lessons: { deleteMany: {}, create: lessons } },
      });
    });
  }

  updateStudent(id: string, input: StudentDto) {
    return serializable(this.db, async (tx) => {
      const date = today();
      const [student, group] = await Promise.all([
        tx.student.findUnique({ where: { id } }),
        tx.classGroup.findUnique({
          where: { id: input.groupId },
          include: seatSelection(date),
        }),
      ]);
      if (!student || !group)
        throw new NotFoundException('Aluno ou turma não encontrado.');
      if (student.status === 'PENDING')
        throw new ConflictException(
          'Use a tela de matrículas para processar esta inscrição.',
        );
      if (input.status && input.status !== student.status)
        throw new ConflictException(
          'Altere a situação pela tela de matrículas.',
        );
      if (student.groupId !== group.id && input.status !== 'INACTIVE') {
        const age = ageOn(student.birthDate, date);
        if (age < group.minAge || age > group.maxAge)
          throw new BadRequestException(
            'A idade está fora da faixa desta turma.',
          );
      }
      if (
        (input.status ?? student.status) === 'ACTIVE' &&
        seatsUsed(group, id) >= group.capacity
      ) {
        throw new ConflictException('Esta turma está sem vagas.');
      }
      return tx.student.update({
        where: { id },
        data: { ...input, name: input.name.trim() },
      });
    });
  }

  async readAttendance(groupId: string, dateInput: string) {
    const date = readDate(dateInput);
    const attendance = await this.db.attendance.findUnique({
      where: { groupId_date: { groupId, date } },
      include: { marks: true },
    });
    const students = await this.db.student.findMany({
      where: {
        OR: [
          { groupId, status: 'ACTIVE' },
          { id: { in: attendance?.marks.map((mark) => mark.studentId) ?? [] } },
        ],
      },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
    const marks = new Map(
      attendance?.marks.map((mark) => [mark.studentId, mark.present]),
    );
    return students.map((student) => ({
      ...student,
      present: marks.get(student.id) ?? false,
    }));
  }

  saveAttendance(input: AttendanceDto) {
    const date = readDate(input.date);
    if (date > today())
      throw new BadRequestException('A chamada não pode estar no futuro.');
    return serializable(this.db, async (tx) => {
      const { groupId, marks } = input;
      const group = await tx.classGroup.findUnique({ where: { id: groupId } });
      if (!group) throw new NotFoundException('Turma não encontrada.');
      const existing = await tx.attendance.findUnique({
        where: { groupId_date: { groupId, date } },
        include: { marks: true },
      });
      const valid = await tx.student.findMany({
        where: {
          OR: [
            { groupId, status: 'ACTIVE' },
            { id: { in: existing?.marks.map((mark) => mark.studentId) ?? [] } },
          ],
        },
        select: { id: true },
      });
      const ids = new Set(valid.map((student) => student.id));
      if (
        marks.length !== ids.size ||
        marks.some((mark) => !ids.has(mark.studentId))
      ) {
        throw new ConflictException(
          'A lista da turma mudou. Recarregue a chamada.',
        );
      }
      return tx.attendance.upsert({
        where: { groupId_date: { groupId, date } },
        create: { groupId, date, marks: { createMany: { data: marks } } },
        update: { marks: { deleteMany: {}, createMany: { data: marks } } },
        select: { id: true },
      });
    });
  }

  async saveEvaluation(input: EvaluationDto) {
    const { studentId, year, term } = input;
    return this.db.evaluation.upsert({
      where: { studentId_year_term: { studentId, year, term } },
      update: input,
      create: input,
    });
  }

  async publishPhoto(input: PhotoDto, file?: Express.Multer.File) {
    if (!file?.size) throw new BadRequestException('Selecione uma foto.');
    const ids = [...new Set(input.studentIds.split(','))];
    const mimeType = photoMime(file.buffer);
    const data = {
      date: readDate(input.date),
      caption: input.caption.trim(),
      mimeType,
      content: new Uint8Array(file.buffer),
      students: { connect: ids.map((id) => ({ id })) },
    };
    return this.db.photo.create({ data, select: photoSummary });
  }
}
