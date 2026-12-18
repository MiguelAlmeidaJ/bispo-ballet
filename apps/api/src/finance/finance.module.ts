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
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { AuthModule, RequireRole, SessionGuard } from '../auth/auth.module';
import type { AuthenticatedRequest } from '../auth/auth.module';
import { ReasonDto } from '../common/reason.dto';
import { PrismaService } from '../database/prisma.service';
import type { Direction } from '../generated/prisma/client';
import { FinanceService } from './finance.service';

class SettlementDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/) date!: string;
  @IsString() @Length(1, 100) accountId!: string;
}

class PaymentDto extends SettlementDto {
  @IsIn(['PIX', 'Boleto', 'Dinheiro', 'Transferência', 'Cartão'])
  method!: string;
  @IsOptional() @IsInt() @Min(0) @Max(100000000) amount?: number;
}

class EntryDto {
  @IsIn(['INCOME', 'EXPENSE']) direction!: Direction;
  @IsString() @Length(1, 180) description!: string;
  @IsString() @Length(1, 80) category!: string;
  @IsInt() @Min(1) @Max(100000000) amount!: number;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) dueDate!: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) competence!: string;
}

class EntryCorrectionDto extends EntryDto {
  @IsString() @Length(5, 500) @Matches(/\S/) reason!: string;
}

class AccountDto {
  @IsString() @Length(1, 80) @Matches(/\S/) name!: string;
  @IsInt() @Min(-1000000000) @Max(1000000000) openingBalance!: number;
}

@Controller('admin/finance')
@UseGuards(SessionGuard)
@RequireRole('ADMIN')
class FinanceController {
  constructor(
    private readonly finance: FinanceService,
    private readonly db: PrismaService,
  ) {}

  @Get()
  overview() {
    return this.finance.overview();
  }

  @Get('history')
  async history() {
    const events = await this.db.auditEvent.findMany({
      where: {
        action: {
          in: [
            'ENROLLMENT_CANCELLED',
            'CHARGE_CANCELLED',
            'PAYMENT_REVERSED',
            'ENTRY_REVERSED',
            'ENTRY_CORRECTED',
          ],
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 200,
    });
    const users = await this.db.user.findMany({
      where: { id: { in: [...new Set(events.map((event) => event.actorId))] } },
      select: { id: true, email: true },
    });
    const emails = new Map(users.map((user) => [user.id, user.email]));
    return events.map((event) => ({
      ...event,
      actor: emails.get(event.actorId) ?? event.actorId,
    }));
  }

  @Patch('charges/:id/cancellation')
  cancelCharge(
    @Param('id') id: string,
    @Body() input: ReasonDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.finance.cancelCharge(id, input.reason, request.identity.id);
  }

  @Post('charges/:id/reversal')
  reversePayment(
    @Param('id') id: string,
    @Body() input: ReasonDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.finance.reversePayment(id, input.reason, request.identity.id);
  }

  @Patch('entries/:id')
  correctEntry(
    @Param('id') id: string,
    @Body() { reason, ...input }: EntryCorrectionDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.finance.correctEntry(id, input, reason, request.identity.id);
  }

  @Post('entries/:id/reversal')
  reverseEntry(
    @Param('id') id: string,
    @Body() input: ReasonDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.finance.reverseEntry(id, input.reason, request.identity.id);
  }

  @Post('charges/:id/payment')
  payCharge(@Param('id') id: string, @Body() input: PaymentDto) {
    return this.finance.payCharge(id, input);
  }

  @Post('entries')
  addEntry(@Body() input: EntryDto) {
    return this.finance.addEntry(input);
  }

  @Patch('entries/:id/settlement')
  settleEntry(@Param('id') id: string, @Body() input: SettlementDto) {
    return this.finance.settleEntry(id, input);
  }

  @Post('accounts')
  createAccount(@Body() input: AccountDto) {
    return this.db.account.create({
      data: { ...input, name: input.name.trim() },
    });
  }

  @Patch('accounts/:id')
  updateAccount(@Param('id') id: string, @Body() input: AccountDto) {
    return this.db.account.update({
      where: { id },
      data: { ...input, name: input.name.trim() },
    });
  }
}

@Module({
  imports: [AuthModule],
  controllers: [FinanceController],
  providers: [FinanceService],
})
export class FinanceModule {}
