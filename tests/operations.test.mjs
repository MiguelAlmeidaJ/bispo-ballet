import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes, randomInt } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import mariadb from 'mariadb';

const root = fileURLToPath(new URL('../', import.meta.url));
const apiDirectory = resolve(root, 'apps/api');

function command(binary, args, options = {}) {
  const result = spawnSync(binary, args, {
    cwd: root,
    encoding: 'utf8',
    ...options,
  });
  assert.equal(
    result.status,
    0,
    (result.error?.message ?? result.stderr) || result.stdout,
  );
  return result.stdout;
}

async function freePort() {
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise((done) => socket.close(done));
  return port;
}

function cpf() {
  const digits = String(randomInt(100000000, 999999999)).split('').map(Number);
  for (const size of [9, 10]) {
    const sum = digits.reduce(
      (total, digit, index) => total + digit * (size + 1 - index),
      0,
    );
    digits.push(((sum * 10) % 11) % 10);
  }
  return digits.join('');
}

test(
  'operação da escola com MySQL ou MariaDB isolado',
  { timeout: 120_000 },
  async (t) => {
    const database = new URL(
      process.env.BISPO_TEST_DATABASE_URL ??
        'mysql://root:bispo_root_dev@127.0.0.1:3307/',
    );
    assert.ok(
      database.protocol === 'mysql:' &&
        ['127.0.0.1', 'localhost'].includes(database.hostname),
      'Use uma instância local de MySQL ou MariaDB.',
    );
    const databaseName = 'bispo_ops_' + randomBytes(6).toString('hex');
    database.pathname = '/';
    const supervisor = await mariadb.createConnection({
      host: database.hostname,
      port: Number(database.port || 3306),
      user: decodeURIComponent(database.username),
      password: decodeURIComponent(database.password),
      connectTimeout: 5000,
    });
    let server;
    let created = false;
    try {
      await supervisor.query(
        `CREATE DATABASE \`${databaseName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      );
      created = true;
      database.pathname = '/' + databaseName;
      const port = await freePort();
      const origin = `http://127.0.0.1:${port}`;
      const adminEmail = 'gestao@example.test';
      const adminPassword = 'Gestao-Teste-Longa-123';
      const env = {
        ...process.env,
        DATABASE_URL: database.toString(),
        API_HOST: '127.0.0.1',
        PORT: String(port),
        WEB_ORIGIN: origin,
        COOKIE_SECURE: 'false',
        ADMIN_EMAIL: adminEmail,
        ADMIN_PASSWORD: adminPassword,
      };
      const node = (entry, ...args) =>
        command(process.execPath, [entry, ...args], { cwd: apiDirectory, env });
      node(
        resolve(root, 'node_modules/prisma/build/index.js'),
        'migrate',
        'deploy',
      );
      node('dist/prisma/seed.js');
      server = spawn(process.execPath, ['dist/src/main.js'], {
        cwd: apiDirectory,
        env,
        stdio: ['ignore', 'ignore', 'pipe'],
      });
      let startupError = '';
      server.stderr.on('data', (chunk) => {
        startupError += chunk.toString();
      });
      let ready = false;
      for (
        let attempt = 0;
        attempt < 100 && server.exitCode === null;
        attempt++
      ) {
        const response = await fetch(origin + '/api/health').catch(() => null);
        if (response?.ok) {
          ready = true;
          break;
        }
        await new Promise((done) => setTimeout(done, 100));
      }
      assert.ok(ready, 'API de teste indisponível: ' + startupError);

      async function request(
        path,
        status,
        { method = 'GET', cookie, body } = {},
      ) {
        const response = await fetch(origin + '/api/' + path, {
          method,
          headers: {
            Origin: origin,
            ...(cookie && { Cookie: cookie }),
            ...(body && { 'Content-Type': 'application/json' }),
          },
          body: body ? JSON.stringify(body) : undefined,
        });
        const content = await response.text();
        assert.equal(response.status, status, `${method} ${path} ${content}`);
        return {
          data: response.headers
            .get('content-type')
            ?.includes('application/json')
            ? JSON.parse(content)
            : content,
          cookie: response.headers.get('set-cookie')?.split(';')[0],
        };
      }
      async function login(user, password, role) {
        return (
          await request('auth/login', 201, {
            method: 'POST',
            body: { login: user, password, role },
          })
        ).cookie;
      }
      const administrator = await login(adminEmail, adminPassword, 'ADMIN');
      const admin = (path, status, method = 'GET', body) =>
        request(path, status, { cookie: administrator, method, body });
      const { data: catalog } = await request('catalog', 200);
      const schoolYear = Number(catalog.today.slice(0, 4)) + 1;
      const { data: rawSettings } = await admin('admin/settings', 200);
      const { id: settingsId, ...settings } = rawSettings;
      assert.equal(settingsId, 1);
      const enabled = {
        ...settings,
        year: schoolYear,
        enrollmentOpen: true,
        contractTerms: 'Cláusulas do teste local 🩰. '.repeat(70).trim(),
      };
      await admin('admin/settings', 200, 'PATCH', enabled);
      const first = {
        studentName: 'Aluno de teste',
        birthDate: `${schoolYear - 8}-01-01`,
        groupId: 'inf1',
        guardianName: 'Responsável de teste',
        cpf: cpf(),
        phone: '32900001234',
        email: 'familia@example.test',
      };
      const initialPassword = 'Familia-Teste-Longa-123';
      async function enroll(path, input, cookie, extra = {}) {
        const { data: preview } = await request(path + '/preview', 201, {
          method: 'POST',
          body: input,
          cookie,
        });
        return (
          await request(path, 201, {
            method: 'POST',
            cookie,
            body: {
              ...input,
              accepted: true,
              signature: first.guardianName,
              contractDigest: preview.digest,
              ...extra,
            },
          })
        ).data;
      }
      const initial = await enroll('enrollments', first, undefined, {
        password: initialPassword,
      });
      const family = await login(first.cpf, initialPassword, 'FAMILY');
      const portal = (path, status = 200, method = 'GET', body) =>
        request(path, status, { cookie: family, method, body });
      const { data: listed } = await admin('admin/enrollments', 200);
      const enrollment = listed.find((item) => item.number === initial.number);
      const { data: initialFinance } = await admin('admin/finance', 200);
      const accountId = initialFinance.accounts[0].id;
      const pay = (chargeId) =>
        admin(`admin/finance/charges/${chargeId}/payment`, 201, 'POST', {
          date: catalog.today,
          accountId,
          method: 'PIX',
        });

      await t.test(
        'matrícula com contrato, pagamento e isolamento familiar',
        async () => {
          await portal('admin/students', 403);
          await request('portal/enrollments/students', 401);
          await admin(
            `admin/enrollments/${enrollment.id}/decision`,
            409,
            'PATCH',
            { approved: true },
          );
          await pay(enrollment.charges[0].id);
          await admin(
            `admin/enrollments/${enrollment.id}/decision`,
            200,
            'PATCH',
            { approved: true },
          );
          const { data } = await portal('portal');
          assert.equal(data.students[0].status, 'ACTIVE');
          const contract = data.students[0].enrollment.contract.id;
          await request(`files/contracts/${contract}`, 401);
          const document = await portal(`files/contracts/${contract}`);
          assert.ok(document.data.includes(enabled.contractTerms));

          const picture = readFileSync(
            resolve(root, 'apps/web/public/brand/fachada.jpg'),
          );
          const photo = new FormData();
          photo.set(
            'file',
            new Blob([picture], { type: 'image/jpeg' }),
            'fachada.jpg',
          );
          photo.set('studentIds', enrollment.student.id);
          photo.set('caption', 'Recordação 🩰');
          photo.set('date', catalog.today);
          const uploaded = await fetch(origin + '/api/admin/photos', {
            method: 'POST',
            headers: { Origin: origin, Cookie: administrator },
            body: photo,
          });
          assert.equal(uploaded.status, 201);
          const { id: photoId } = await uploaded.json();
          const image = await fetch(`${origin}/api/files/photos/${photoId}`, {
            headers: { Cookie: family },
          });
          assert.equal(image.status, 200);
          assert.deepEqual(Buffer.from(await image.arrayBuffer()), picture);
        },
      );

      const sibling = {
        studentName: 'Segundo aluno',
        birthDate: first.birthDate,
        groupId: 'inf1',
      };
      const renewal = {
        studentId: enrollment.student.id,
        studentName: first.studentName,
        birthDate: first.birthDate,
        groupId: 'inf1',
      };
      let renewed;
      await t.test(
        'segundo aluno no mesmo CPF e rematrícula em ano diferente',
        async () => {
          await enroll('portal/enrollments', sibling, family);
          await portal('portal/enrollments/preview', 409, 'POST', sibling);
          await portal('portal/enrollments/preview', 409, 'POST', renewal);
          await admin('admin/settings', 200, 'PATCH', {
            ...enabled,
            year: schoolYear + 1,
          });
          renewed = await enroll('portal/enrollments', renewal, family);
          const { data } = await portal('portal');
          assert.equal(data.students.length, 2);
          const student = data.students.find(
            (item) => item.id === renewal.studentId,
          );
          assert.equal(student.status, 'ACTIVE');
          assert.deepEqual(
            student.enrollments.map((item) => item.schoolYear),
            [schoolYear + 1, schoolYear],
          );
        },
      );

      await t.test(
        'cancelamento preserva pagamentos e estornos deixam histórico',
        async () => {
          const { data: current } = await admin('admin/enrollments', 200);
          const next = current.find((item) => item.number === renewed.number);
          await pay(next.charges[0].id);
          await admin(`admin/enrollments/${next.id}/decision`, 200, 'PATCH', {
            approved: true,
          });
          const { data: finance } = await admin('admin/finance', 200);
          const tuition = finance.charges.find(
            (charge) =>
              charge.enrollmentId === next.id && charge.kind === 'TUITION',
          );
          await pay(tuition.id);
          await admin(
            `admin/enrollments/${next.id}/cancellation`,
            200,
            'PATCH',
            {
              effectiveDate: catalog.today,
              reason: 'Desistência registrada em teste',
            },
          );
          const { data: cancelled } = await admin('admin/finance', 200);
          assert.ok(
            cancelled.charges.some(
              (item) =>
                item.enrollmentId === next.id && item.status === 'CANCELLED',
            ),
          );
          assert.equal(
            cancelled.charges.find((item) => item.id === tuition.id).status,
            'PAID',
          );
          await admin(
            `admin/finance/charges/${tuition.id}/reversal`,
            201,
            'POST',
            { reason: 'Pagamento registrado em duplicidade' },
          );
          const { data: entry } = await admin(
            'admin/finance/entries',
            201,
            'POST',
            {
              direction: 'EXPENSE',
              description: 'Material',
              category: 'Escola',
              amount: 2300,
              dueDate: catalog.today,
              competence: catalog.today,
            },
          );
          const settlement = { date: catalog.today, accountId };
          await admin(
            `admin/finance/entries/${entry.id}/settlement`,
            200,
            'PATCH',
            settlement,
          );
          await admin(
            `admin/finance/entries/${entry.id}/reversal`,
            201,
            'POST',
            { reason: 'Baixa na conta incorreta' },
          );
          const updated = await admin(
            `admin/finance/entries/${entry.id}`,
            200,
            'PATCH',
            {
              direction: 'EXPENSE',
              description: 'Material corrigido',
              category: 'Escola',
              amount: 2400,
              dueDate: catalog.today,
              competence: catalog.today,
              reason: 'Valor conferido no comprovante',
            },
          );
          assert.equal(updated.data.amount, 2400);
          const { data: history } = await admin('admin/finance/history', 200);
          [
            'ENROLLMENT_CANCELLED',
            'PAYMENT_REVERSED',
            'ENTRY_REVERSED',
            'ENTRY_CORRECTED',
          ].forEach((action) => {
            assert.ok(
              history.some(
                (event) =>
                  event.action === action && event.actor === adminEmail,
              ),
            );
          });
        },
      );

      await t.test(
        'recuperação de senha só pode ser usada uma vez e revoga a sessão',
        async () => {
          const { data } = await admin(
            `auth/families/${enrollment.student.family.id}/recovery`,
            201,
            'POST',
          );
          const nextPassword = 'Familia-Teste-Trocada-123';
          const body = { code: data.code, password: nextPassword };
          await request('auth/recovery', 201, { method: 'POST', body });
          await request('auth/recovery', 400, { method: 'POST', body });
          await portal('portal', 401);
          const session = await login(first.cpf, nextPassword, 'FAMILY');
          await request('auth/contact', 200, {
            method: 'PATCH',
            cookie: session,
            body: {
              phone: '32988888888',
              address: 'Rua de teste',
              currentPassword: nextPassword,
            },
          });
          const { data: contact } = await request('auth/contact', 200, {
            cookie: session,
          });
          assert.equal(contact.address, 'Rua de teste');
        },
      );
    } finally {
      if (server && server.exitCode === null && server.signalCode === null) {
        const exited = once(server, 'exit');
        server.kill();
        await exited;
      }
      try {
        if (created)
          await supervisor.query(`DROP DATABASE \`${databaseName}\``);
      } finally {
        await supervisor.end();
      }
    }
  },
);
