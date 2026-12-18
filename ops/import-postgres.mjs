import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import mariadb from 'mariadb';
import pg from 'pg';

// A ordem mantém as chaves estrangeiras ativas durante toda a transferência.
const tables = [
  'User',
  'Family',
  'ClassGroup',
  'Lesson',
  'Student',
  'Enrollment',
  'Contract',
  'Attendance',
  'AttendanceMark',
  'Evaluation',
  'Notice',
  'Photo',
  '_PhotoToStudent',
  'Account',
  'Charge',
  'ChargePayment',
  'LedgerEntry',
  'SchoolSettings',
  'AuditEvent',
];
const transientTables = ['Session', 'RecoveryCode'];
const mysqlIdentifier = (name) => '`' + name.replaceAll('`', '``') + '`';

async function transfer() {
  const sourceUrl = process.env.POSTGRES_SOURCE_URL;
  const apiEnv = new URL('../apps/api/.env', import.meta.url);
  const targetUrl =
    process.env.DATABASE_URL ??
    parse(readFileSync(fileURLToPath(apiEnv))).DATABASE_URL;
  if (
    !sourceUrl ||
    !['postgres:', 'postgresql:'].includes(new URL(sourceUrl).protocol)
  ) {
    throw new Error(
      'Defina POSTGRES_SOURCE_URL com a conexão PostgreSQL de origem.',
    );
  }
  if (!targetUrl || new URL(targetUrl).protocol !== 'mysql:') {
    throw new Error('Defina DATABASE_URL com a conexão MySQL de destino.');
  }
  const source = new pg.Client({
    connectionString: sourceUrl,
    connectionTimeoutMillis: 5000,
    types: {
      getTypeParser(oid, format) {
        return [1082, 1114].includes(oid)
          ? (value) => value
          : pg.types.getTypeParser(oid, format);
      },
    },
  });
  let target;
  await source.connect();
  try {
    target = await mariadb.createConnection(
      targetUrl.replace(/^mysql:/, 'mariadb:'),
    );
    await source.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    await target.query('SET TRANSACTION ISOLATION LEVEL SERIALIZABLE');
    await target.beginTransaction();

    for (const table of [...tables, ...transientTables]) {
      const rows = await target.query(
        `SELECT 1 FROM ${mysqlIdentifier(table)} LIMIT 1`,
      );
      if (rows.length)
        throw new Error(
          `O destino já tem dados em ${table}. Use uma base migrada e vazia, antes do seed.`,
        );
    }

    const totals = [];
    for (const table of tables) {
      await source.query(
        `DECLARE bispo_transfer NO SCROLL CURSOR FOR SELECT * FROM public."${table}"`,
      );
      let count = 0;
      for (;;) {
        const { fields, rows } = await source.query(
          `FETCH ${table === 'Photo' ? 1 : 100} FROM bispo_transfer`,
        );
        if (!rows.length) break;
        const columns = fields
          .map((field) => mysqlIdentifier(field.name))
          .join(', ');
        const placeholders = fields.map(() => '?').join(', ');
        const sql = `INSERT INTO ${mysqlIdentifier(table)} (${columns}) VALUES (${placeholders})`;
        for (const row of rows) {
          const values = fields.map(({ name, dataTypeID }) =>
            [114, 3802].includes(dataTypeID)
              ? JSON.stringify(row[name])
              : row[name],
          );
          await target.query(sql, values);
          count++;
        }
      }
      await source.query('CLOSE bispo_transfer');
      const [{ total }] = await target.query(
        `SELECT COUNT(*) AS total FROM ${mysqlIdentifier(table)}`,
      );
      if (Number(total) !== count)
        throw new Error(`Contagem diferente em ${table}.`);
      totals.push([table, count]);
    }
    await source.query('COMMIT');
    await target.commit();
    for (const [table, count] of totals) console.info(`${table}: ${count}`);
    console.info(
      'Transferência concluída. Os acessos precisam de um novo login.',
    );
  } catch (error) {
    await target?.rollback().catch(() => {});
    throw error;
  } finally {
    await Promise.allSettled([source.end(), target?.end()]);
  }
}

transfer().catch((error) => {
  const code = error.code ? ` [${error.code}]` : '';
  // Erros emitidos pelo driver podem incluir parâmetros SQL com dados pessoais.
  console.error(error.code ? `Falha na transferência${code}.` : error.message);
  process.exitCode = 1;
});
