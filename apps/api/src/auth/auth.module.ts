import { randomBytes } from 'node:crypto';
import {
  Body,
  CanActivate,
  Controller,
  ExecutionContext,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  Post,
  Param,
  Patch,
  Req,
  Res,
  SetMetadata,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Throttle } from '@nestjs/throttler';
import { IsIn, IsString, Length, Matches } from 'class-validator';
import type { Request, Response } from 'express';
import { PrismaService } from '../database/prisma.service';
import type { Role } from '../generated/prisma/client';
import { digest, verifyPassword } from './password';
import { AccountService } from './account.service';

const cookieName = 'bispo_session';
const sessionAge = 7 * 24 * 60 * 60 * 1000;
const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.COOKIE_SECURE === 'true',
  path: '/',
};

export interface Identity {
  id: string;
  email: string;
  role: Role;
  family: { id: string; name: string } | null;
}

export interface AuthenticatedRequest extends Request {
  identity: Identity;
}

function sessionToken(request: Request) {
  return request.headers.cookie?.match(
    /(?:^|;\s*)bispo_session=([a-f0-9]{64})(?:;|$)/,
  )?.[1];
}

export const RequireRole = (role: Role) => SetMetadata('role', role);

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly db: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = sessionToken(request);
    if (!token) throw new UnauthorizedException('Entre para continuar.');
    const session = await this.db.session.findUnique({
      where: { tokenHash: digest(token) },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            family: { select: { id: true, name: true } },
          },
        },
      },
    });
    if (!session || session.expiresAt <= new Date())
      throw new UnauthorizedException('Sessão expirada.');
    const role = this.reflector.getAllAndOverride<Role>('role', [
      context.getHandler(),
      context.getClass(),
    ]);
    if (role && role !== session.user.role)
      throw new ForbiddenException('Acesso restrito.');
    request.identity = session.user;
    return true;
  }
}

class LoginDto {
  @IsString() @Length(3, 254) login!: string;
  @IsString() @Length(1, 128) password!: string;
  @IsIn(['ADMIN', 'FAMILY']) role!: Role;
}

class RecoverDto {
  @Matches(/^[a-f0-9]{64}$/) code!: string;
  @IsString() @Length(12, 128) password!: string;
}

class ContactDto {
  @Matches(/^[0-9+()\- ]{10,22}$/) phone!: string;
  @IsString() @Length(0, 240) address!: string;
  @IsString() @Length(1, 128) currentPassword!: string;
}

@Controller('auth')
class AuthController {
  constructor(
    private readonly db: PrismaService,
    private readonly account: AccountService,
  ) {}

  @Post('recovery')
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  recover(@Body() input: RecoverDto) {
    return this.account.recover(input.code, input.password);
  }

  @Post('families/:id/recovery')
  @UseGuards(SessionGuard)
  @RequireRole('ADMIN')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  issue(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.account.issueRecovery(id, request.identity.id);
  }

  @Get('contact')
  @UseGuards(SessionGuard)
  @RequireRole('FAMILY')
  contact(@Req() request: AuthenticatedRequest) {
    return this.account.contact(request.identity.family!.id);
  }

  @Patch('contact')
  @UseGuards(SessionGuard)
  @RequireRole('FAMILY')
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  updateContact(
    @Req() request: AuthenticatedRequest,
    @Body() input: ContactDto,
  ) {
    return this.account.updateContact(
      request.identity.id,
      request.identity.family!.id,
      input,
    );
  }

  @Post('login')
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  async login(
    @Body() data: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const login = data.login.trim().toLowerCase();
    const user = await this.db.user.findFirst({
      where: {
        role: data.role,
        OR: [
          { email: login },
          ...(data.role === 'FAMILY' && /^[\d.\-\s]+$/.test(login)
            ? [{ family: { cpf: login.replace(/\D/g, '') } }]
            : []),
        ],
      },
    });
    if (!(await verifyPassword(data.password, user?.passwordHash)) || !user) {
      throw new UnauthorizedException('Credenciais inválidas.');
    }
    const token = randomBytes(32).toString('hex');
    const previous = sessionToken(request);
    await this.db.$transaction([
      this.db.session.deleteMany({
        where: {
          OR: [
            { userId: user.id, expiresAt: { lte: new Date() } },
            ...(previous ? [{ tokenHash: digest(previous) }] : []),
          ],
        },
      }),
      this.db.session.create({
        data: {
          tokenHash: digest(token),
          userId: user.id,
          expiresAt: new Date(Date.now() + sessionAge),
        },
      }),
    ]);
    response.cookie(cookieName, token, {
      ...cookieOptions,
      maxAge: sessionAge,
    });
    return { role: user.role };
  }

  @Get('session')
  @UseGuards(SessionGuard)
  session(@Req() request: AuthenticatedRequest) {
    return request.identity;
  }

  @Post('logout')
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const token = sessionToken(request);
    if (token)
      await this.db.session.deleteMany({ where: { tokenHash: digest(token) } });
    response.clearCookie(cookieName, cookieOptions);
    return { ok: true };
  }
}

@Module({
  controllers: [AuthController],
  providers: [SessionGuard, AccountService],
  exports: [SessionGuard],
})
export class AuthModule {}
