import 'dotenv/config';
import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module';
import { DatabaseErrorFilter } from './common/database-error.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const allowedOrigin = new URL(
    process.env.WEB_ORIGIN ?? 'http://localhost:3000',
  ).origin;
  const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
  app.use((request: Request, response: Response, next: NextFunction) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'no-store');
    const origin = request.headers.origin;
    if (
      !safeMethods.has(request.method) &&
      (origin ? origin !== allowedOrigin : Boolean(request.headers.cookie))
    ) {
      response.status(403).json({ message: 'Origem da requisição inválida.' });
      return;
    }
    next();
  });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalFilters(new DatabaseErrorFilter());
  app.enableShutdownHooks();
  await app.listen(
    Number(process.env.PORT ?? 3001),
    process.env.API_HOST ?? '127.0.0.1',
  );
}

void bootstrap();
