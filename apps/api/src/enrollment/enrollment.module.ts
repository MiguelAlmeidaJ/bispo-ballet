import {
  Body,
  Controller,
  Get,
  Module,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsBoolean, Matches } from 'class-validator';
import { AuthModule, RequireRole, SessionGuard } from '../auth/auth.module';
import type { AuthenticatedRequest } from '../auth/auth.module';
import { ReasonDto } from '../common/reason.dto';
import { PrismaService } from '../database/prisma.service';
import {
  EnrollmentDto,
  FamilyEnrollmentDto,
  FamilyPreviewDto,
  PreviewDto,
  SettingsDto,
} from './enrollment.dto';
import { EnrollmentService } from './enrollment.service';

class DecisionDto {
  @IsBoolean() approved!: boolean;
}

class CancellationDto extends ReasonDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/) effectiveDate!: string;
}

@Controller()
class EnrollmentController {
  constructor(private readonly enrollment: EnrollmentService) {}

  @Get('catalog')
  catalog() {
    return this.enrollment.catalog();
  }

  @Post('enrollments/preview')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  preview(@Body() input: PreviewDto) {
    return this.enrollment.preview(input);
  }

  @Post('enrollments')
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  create(@Body() input: EnrollmentDto) {
    return this.enrollment.create(input);
  }
}

@Controller('portal/enrollments')
@UseGuards(SessionGuard)
@RequireRole('FAMILY')
class FamilyEnrollmentController {
  constructor(
    private readonly enrollment: EnrollmentService,
    private readonly db: PrismaService,
  ) {}

  @Get('students')
  students(@Req() request: AuthenticatedRequest) {
    return this.db.student.findMany({
      where: { familyId: request.identity.family!.id },
      select: {
        id: true,
        name: true,
        birthDate: true,
        status: true,
        groupId: true,
      },
      orderBy: { name: 'asc' },
    });
  }

  @Post('preview')
  preview(
    @Body() input: FamilyPreviewDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.enrollment.preview(input, request.identity.family!.id);
  }

  @Post()
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  create(
    @Body() input: FamilyEnrollmentDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.enrollment.create(input, request.identity.family!.id);
  }
}

@Controller('admin')
@UseGuards(SessionGuard)
@RequireRole('ADMIN')
class EnrollmentAdminController {
  constructor(
    private readonly enrollment: EnrollmentService,
    private readonly db: PrismaService,
  ) {}

  @Get('enrollments')
  list() {
    return this.enrollment.list();
  }

  @Patch('enrollments/:id/decision')
  decide(@Param('id') id: string, @Body() input: DecisionDto) {
    return this.enrollment.decide(id, input.approved);
  }

  @Patch('enrollments/:id/cancellation')
  cancel(
    @Param('id') id: string,
    @Body() input: CancellationDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.enrollment.cancel(
      id,
      input.effectiveDate,
      input.reason,
      request.identity.id,
    );
  }

  @Get('settings')
  settings() {
    return this.db.schoolSettings.findUnique({ where: { id: 1 } });
  }

  @Patch('settings')
  saveSettings(@Body() input: SettingsDto) {
    return this.enrollment.saveSettings(input);
  }
}

@Module({
  imports: [AuthModule],
  controllers: [
    EnrollmentController,
    EnrollmentAdminController,
    FamilyEnrollmentController,
  ],
  providers: [EnrollmentService],
})
export class EnrollmentModule {}
