import 'dotenv/config';
import { hashPassword } from '../src/auth/password';
import { databaseAdapter } from '../src/database/prisma.service';
import { PrismaClient } from '../src/generated/prisma/client';

const db = new PrismaClient({ adapter: databaseAdapter() });

async function seed() {
  await db.schoolSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      year: 2027,
      enrollmentOpen: false,
      enrollmentFee: 15000,
      tuition: 16500,
      discount: 1500,
      dueDay: 5,
      finePercent: 2,
      interestPercent: 1,
      firstMonth: 2,
      lastMonth: 12,
      paymentDirections:
        'Solicite os dados de pagamento à secretaria pelo WhatsApp (32) 99114-6817.',
      contractTerms: '',
    },
  });
  const groups = [
    {
      id: 'baby',
      name: 'Baby Class',
      minAge: 3,
      maxAge: 5,
      capacity: 12,
      room: 'Sala Rosa',
      description:
        'Primeiro contato com o ballet, com musicalidade, coordenação e imaginação.',
      days: [2, 4],
      startsAt: '14:00',
      endsAt: '14:50',
    },
    {
      id: 'inf1',
      name: 'Infantil I',
      minAge: 6,
      maxAge: 8,
      capacity: 12,
      room: 'Sala Rosa',
      description: 'Posições básicas, barra introdutória e postura.',
      days: [2, 4],
      startsAt: '15:00',
      endsAt: '16:00',
    },
    {
      id: 'inf2',
      name: 'Infantil II',
      minAge: 9,
      maxAge: 11,
      capacity: 12,
      room: 'Sala Salmão',
      description: 'Barra completa, centro, giros e preparação para exames.',
      days: [1, 3],
      startsAt: '16:00',
      endsAt: '17:00',
    },
    {
      id: 'juv',
      name: 'Juvenil',
      minAge: 12,
      maxAge: 16,
      capacity: 12,
      room: 'Sala Salmão',
      description:
        'Técnica avançada, pontas com liberação da professora e repertório.',
      days: [1, 3],
      startsAt: '17:15',
      endsAt: '18:30',
    },
    {
      id: 'adu',
      name: 'Adulto',
      minAge: 17,
      maxAge: 120,
      capacity: 14,
      room: 'Sala Salmão',
      description:
        'Ballet para iniciantes e retomada, com postura, alongamento e bem-estar.',
      days: [5, 6],
      startsAt: '19:00',
      endsAt: '20:15',
    },
  ];
  for (const { days, startsAt, endsAt, ...group } of groups) {
    await db.classGroup.upsert({
      where: { id: group.id },
      update: {},
      create: {
        ...group,
        lessons: {
          create: days.map((weekday) => ({
            weekday,
            startsAt: group.id === 'adu' && weekday === 6 ? '09:00' : startsAt,
            endsAt: group.id === 'adu' && weekday === 6 ? '10:15' : endsAt,
          })),
        },
      },
    });
  }
  for (const name of ['Conta bancária', 'Caixa da escola']) {
    await db.account.upsert({ where: { name }, update: {}, create: { name } });
  }
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email && !password) {
    console.info(
      'Catálogo inicial carregado. Configure ADMIN_EMAIL e ADMIN_PASSWORD para criar a gestão.',
    );
    return;
  }
  if (
    !email ||
    !/^\S+@\S+\.\S+$/.test(email) ||
    !password ||
    password.length < 12 ||
    password.length > 128
  ) {
    throw new Error(
      'Informe ADMIN_EMAIL válido e ADMIN_PASSWORD com 12 a 128 caracteres.',
    );
  }
  const existing = await db.user.findUnique({ where: { email } });
  if (existing?.role === 'FAMILY')
    throw new Error('Este e-mail já pertence a uma família.');
  if (!existing)
    await db.user.create({
      data: {
        email,
        role: 'ADMIN',
        passwordHash: await hashPassword(password),
      },
    });
  console.info('Catálogo e acesso de gestão disponíveis.');
}

seed()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
