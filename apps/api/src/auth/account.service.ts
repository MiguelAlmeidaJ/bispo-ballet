import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { serializable } from '../database/transaction';
import { digest, hashPassword, verifyPassword } from './password';

@Injectable()
export class AccountService {
  constructor(private readonly db: PrismaService) {}

  issueRecovery(familyId: string, actorId: string) {
    const code = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 30 * 60_000);
    return serializable(this.db, async (tx) => {
      const family = await tx.family.findUnique({
        where: { id: familyId },
        select: { userId: true },
      });
      if (!family) throw new NotFoundException('Família não encontrada.');
      await tx.recoveryCode.deleteMany({ where: { userId: family.userId } });
      await tx.recoveryCode.create({
        data: { tokenHash: digest(code), userId: family.userId, expiresAt },
      });
      await tx.auditEvent.create({
        data: {
          actorId,
          action: 'RECOVERY_ISSUED',
          subjectId: familyId,
          reason: 'Recuperação solicitada à secretaria',
          details: { expiresAt: expiresAt.toISOString() },
        },
      });
      return { code, expiresAt };
    });
  }

  async recover(code: string, password: string) {
    const tokenHash = digest(code);
    const saved = await this.db.recoveryCode.findUnique({
      where: { tokenHash },
    });
    if (!saved || saved.expiresAt <= new Date())
      throw new BadRequestException(
        'O link de recuperação venceu ou já foi usado.',
      );
    const passwordHash = await hashPassword(password);
    return serializable(this.db, async (tx) => {
      const consumed = await tx.recoveryCode.deleteMany({
        where: { tokenHash, expiresAt: { gt: new Date() } },
      });
      if (!consumed.count)
        throw new BadRequestException(
          'O link de recuperação venceu ou já foi usado.',
        );
      await tx.user.update({
        where: { id: saved.userId },
        data: { passwordHash },
      });
      await tx.session.deleteMany({ where: { userId: saved.userId } });
      return { ok: true };
    });
  }

  contact(familyId: string) {
    return this.db.family.findUnique({
      where: { id: familyId },
      select: {
        phone: true,
        address: true,
        user: { select: { email: true } },
      },
    });
  }

  async updateContact(
    userId: string,
    familyId: string,
    input: { phone: string; address: string; currentPassword: string },
  ) {
    const phone = input.phone.replace(/\D/g, '');
    if (phone.length < 10 || phone.length > 15)
      throw new BadRequestException('Confira o número de telefone.');
    const user = await this.db.user.findUnique({ where: { id: userId } });
    if (
      !user ||
      !(await verifyPassword(input.currentPassword, user.passwordHash))
    )
      throw new UnauthorizedException('Senha atual incorreta.');
    return this.db.family.update({
      where: { id: familyId },
      data: { phone, address: input.address.trim() },
      select: { phone: true, address: true },
    });
  }
}
