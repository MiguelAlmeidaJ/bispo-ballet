import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { Prisma } from '../generated/prisma/client';

@Catch(Prisma.PrismaClientKnownRequestError)
export class DatabaseErrorFilter implements ExceptionFilter {
  catch(error: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    if (error.code === 'P2025') {
      response
        .status(HttpStatus.NOT_FOUND)
        .json({ message: 'Registro não encontrado.' });
      return;
    }
    if (['P2002', 'P2003', 'P2018', 'P2034'].includes(error.code)) {
      response.status(HttpStatus.CONFLICT).json({
        message:
          'Não foi possível salvar com os dados atuais. Recarregue a página e confira o registro.',
      });
      return;
    }
    response
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .json({ message: 'Não foi possível concluir a operação.' });
  }
}
