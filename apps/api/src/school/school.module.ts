import {
  Body,
  Controller,
  Delete,
  Get,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthModule, RequireRole, SessionGuard } from '../auth/auth.module';
import type { AuthenticatedRequest } from '../auth/auth.module';
import { dateKey, today } from '../common/dates';
import { PrismaService } from '../database/prisma.service';
import { chargeSummary } from '../finance/finance.service';
import {
  AttendanceDto,
  EvaluationDto,
  GroupDto,
  NoticeDto,
  PhotoDto,
  StudentDto,
} from './school.dto';
import { photoSummary, SchoolService } from './school.service';

@Controller('admin')
@UseGuards(SessionGuard)
@RequireRole('ADMIN')
class SchoolAdminController {
  constructor(
    private readonly db: PrismaService,
    private readonly school: SchoolService,
  ) {}

  @Get('students')
  students() {
    return this.db.student.findMany({
      orderBy: { name: 'asc' },
      include: { family: true, group: true },
    });
  }

  @Patch('students/:id')
  student(@Param('id') id: string, @Body() input: StudentDto) {
    return this.school.updateStudent(id, input);
  }

  @Post('groups')
  createGroup(@Body() input: GroupDto) {
    return this.school.saveGroup(input);
  }

  @Put('groups/:id')
  editGroup(@Param('id') id: string, @Body() input: GroupDto) {
    return this.school.saveGroup(input, id);
  }

  @Get('attendance')
  attendance(@Query('groupId') groupId: string, @Query('date') date: string) {
    return this.school.readAttendance(groupId, date);
  }

  @Put('attendance')
  saveAttendance(@Body() input: AttendanceDto) {
    return this.school.saveAttendance(input);
  }

  @Get('evaluations')
  evaluations() {
    return this.db.evaluation.findMany({
      orderBy: [{ year: 'desc' }, { term: 'desc' }],
      include: { student: { select: { name: true } } },
    });
  }

  @Put('evaluations')
  evaluate(@Body() input: EvaluationDto) {
    return this.school.saveEvaluation(input);
  }

  @Get('notices')
  notices() {
    return this.db.notice.findMany({ orderBy: { createdAt: 'desc' } });
  }

  @Post('notices')
  createNotice(@Body() input: NoticeDto) {
    return this.db.notice.create({ data: input });
  }

  @Patch('notices/:id')
  editNotice(@Param('id') id: string, @Body() input: NoticeDto) {
    return this.db.notice.update({ where: { id }, data: input });
  }

  @Delete('notices/:id')
  async deleteNotice(@Param('id') id: string) {
    await this.db.notice.delete({ where: { id } });
    return { ok: true };
  }

  @Get('photos')
  photos() {
    return this.db.photo.findMany({
      select: photoSummary,
      orderBy: { date: 'desc' },
    });
  }

  @Post('photos')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 3 },
    }),
  )
  photo(@Body() input: PhotoDto, @UploadedFile() file?: Express.Multer.File) {
    return this.school.publishPhoto(input, file);
  }

  @Delete('photos/:id')
  async removePhoto(@Param('id') id: string) {
    await this.db.photo.delete({ where: { id } });
    return { ok: true };
  }

  @Get('contracts')
  contracts() {
    return this.db.contract.findMany({
      orderBy: { signedAt: 'desc' },
      omit: { body: true },
      include: {
        enrollment: {
          select: { number: true, student: { select: { name: true } } },
        },
      },
    });
  }
}

@Controller('portal')
@UseGuards(SessionGuard)
@RequireRole('FAMILY')
class PortalController {
  constructor(private readonly db: PrismaService) {}

  @Get()
  async overview(@Req() request: AuthenticatedRequest) {
    const familyId = request.identity.family!.id;
    const date = today();
    const [students, notices, charges, photos, settings] =
      await this.db.$transaction(
        [
          this.db.student.findMany({
            where: { familyId },
            orderBy: { name: 'asc' },
            select: {
              id: true,
              name: true,
              status: true,
              group: {
                include: {
                  lessons: {
                    orderBy: [{ weekday: 'asc' }, { startsAt: 'asc' }],
                  },
                },
              },
              attendance: {
                select: {
                  present: true,
                  attendance: { select: { date: true } },
                },
                orderBy: { attendance: { date: 'desc' } },
              },
              evaluations: { orderBy: [{ year: 'desc' }, { term: 'desc' }] },
              enrollments: {
                orderBy: [{ schoolYear: 'desc' }, { number: 'desc' }],
                select: {
                  number: true,
                  schoolYear: true,
                  status: true,
                  endedOn: true,
                  reservedUntil: true,
                  contract: {
                    select: {
                      id: true,
                      signedBy: true,
                      signedAt: true,
                      digest: true,
                    },
                  },
                  charges: {
                    where: { kind: 'ENROLLMENT', payment: { isNot: null } },
                    select: { id: true },
                  },
                },
              },
            },
          }),
          this.db.notice.findMany({ orderBy: { createdAt: 'desc' } }),
          this.db.charge.findMany({
            where: {
              student: { familyId },
              cancelledAt: null,
              OR: [
                { payment: { isNot: null } },
                { enrollment: { status: { in: ['APPROVED', 'CANCELLED'] } } },
                {
                  kind: 'ENROLLMENT',
                  enrollment: {
                    status: 'PENDING',
                    reservedUntil: { gte: date },
                  },
                },
              ],
            },
            orderBy: { dueDate: 'asc' },
            include: { payment: true, student: { select: { name: true } } },
          }),
          this.db.photo.findMany({
            where: { students: { some: { familyId } } },
            orderBy: { date: 'desc' },
            select: {
              id: true,
              date: true,
              caption: true,
              students: {
                where: { familyId },
                select: { id: true, name: true },
              },
            },
          }),
          this.db.schoolSettings.findUnique({
            where: { id: 1 },
            select: { paymentDirections: true },
          }),
        ],
        { isolationLevel: 'RepeatableRead' },
      );
    return {
      name: request.identity.family!.name,
      notices,
      photos,
      paymentDirections: settings?.paymentDirections ?? '',
      charges: charges.map((charge) => chargeSummary(charge, date)),
      students: students.map(({ enrollments, ...student }) => {
        const history = enrollments.map(({ charges: payments, ...info }) => ({
          ...info,
          status:
            info.status === 'PENDING' &&
            info.reservedUntil < date &&
            !payments.length
              ? 'EXPIRED'
              : info.status,
        }));
        return {
          ...student,
          status:
            student.status === 'PENDING' && history[0]?.status === 'EXPIRED'
              ? 'INACTIVE'
              : student.status,
          enrollment: history[0] ?? null,
          enrollments: history,
        };
      }),
    };
  }
}

@Controller('files')
@UseGuards(SessionGuard)
class FilesController {
  constructor(private readonly db: PrismaService) {}

  @Get('receipts/:id')
  async receipt(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    const scope =
      request.identity.role === 'ADMIN'
        ? {}
        : { student: { familyId: request.identity.family!.id } };
    const charge = await this.db.charge.findFirst({
      where: { id, ...scope, payment: { isNot: null } },
      include: {
        payment: true,
        student: { select: { name: true, family: { select: { name: true } } } },
      },
    });
    if (!charge?.payment) throw new NotFoundException('Recibo não encontrado.');
    const price = new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(charge.payment.amount / 100);
    const description =
      charge.kind === 'ENROLLMENT'
        ? 'Matrícula'
        : 'Mensalidade de ' + dateKey(charge.dueDate).slice(0, 7);
    const content = [
      'BISPO BALLET · RECIBO DE PAGAMENTO',
      `Referência: ${charge.id}`,
      `Responsável: ${charge.student.family.name}`,
      `Aluno: ${charge.student.name}`,
      description,
      `Valor recebido: ${price}`,
      `Pago em ${dateKey(charge.payment.date).split('-').reverse().join('/')} via ${charge.payment.method}.`,
    ].join('\n');
    return new StreamableFile(Buffer.from(content, 'utf8'), {
      type: 'text/plain; charset=utf-8',
      disposition: 'attachment; filename="recibo-bispo-ballet.txt"',
    });
  }

  @Get('photos/:id')
  async photo(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    const where =
      request.identity.role === 'ADMIN'
        ? { id }
        : { id, students: { some: { familyId: request.identity.family!.id } } };
    const photo = await this.db.photo.findFirst({
      where,
      select: { mimeType: true, content: true },
    });
    if (!photo) throw new NotFoundException('Foto não encontrada.');
    return new StreamableFile(photo.content, { type: photo.mimeType });
  }

  @Get('contracts/:id')
  async contract(
    @Param('id') id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    const where =
      request.identity.role === 'ADMIN'
        ? { id }
        : {
            id,
            enrollment: { student: { familyId: request.identity.family!.id } },
          };
    const contract = await this.db.contract.findFirst({ where });
    if (!contract) throw new NotFoundException('Contrato não encontrado.');
    const signature = `Assinado por: ${contract.signedBy}\nData: ${contract.signedAt.toISOString()}\nSHA-256: ${contract.digest}`;
    return new StreamableFile(
      Buffer.from(contract.body + '\n\n' + signature, 'utf8'),
      {
        type: 'text/plain; charset=utf-8',
        disposition: 'attachment; filename="contrato-bispo-ballet.txt"',
      },
    );
  }
}

@Module({
  imports: [AuthModule],
  controllers: [SchoolAdminController, PortalController, FilesController],
  providers: [SchoolService],
})
export class SchoolModule {}
