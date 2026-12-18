import {
  Global,
  Injectable,
  Module,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../generated/prisma/client';

export function databaseAdapter() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString)
    throw new Error('Defina DATABASE_URL em apps/api/.env.');
  const url = new URL(connectionString);
  if (url.protocol !== 'mysql:' || url.pathname.length <= 1)
    throw new Error(
      'DATABASE_URL deve apontar para um banco MySQL ou MariaDB.',
    );
  const ssl = url.searchParams.get('sslaccept');
  return new PrismaMariaDb({
    host: url.hostname.replace(/^\[|\]$/g, ''),
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
    connectTimeout: 5000,
    connectionLimit: 5,
    timezone: '+00:00',
    ...(ssl && { ssl: { rejectUnauthorized: ssl !== 'accept_invalid_certs' } }),
  });
}

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    super({ adapter: databaseAdapter() });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}

@Global()
@Module({ providers: [PrismaService], exports: [PrismaService] })
export class DatabaseModule {}
