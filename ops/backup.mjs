import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { closeSync, mkdirSync, openSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const { values } = parseArgs({
  options: {
    output: { type: 'string' },
    database: { type: 'string' },
    verify: { type: 'boolean' },
  },
});

function mysql(tool, args, stdio = ['ignore', 'pipe', 'pipe']) {
  const result = spawnSync(
    'docker',
    [
      'compose',
      'exec',
      '-T',
      'mysql',
      'sh',
      '-c',
      'export MYSQL_PWD="$MARIADB_ROOT_PASSWORD"; exec "$@"',
      'backup',
      tool,
      '--user=root',
      ...args,
    ],
    { cwd: root, encoding: 'utf8', stdio },
  );
  if (result.status !== 0)
    throw new Error(
      result.error?.message ??
        (result.stderr?.trim() || 'Falha no MariaDB do Compose.'),
    );
  return result.stdout?.trim();
}

function backup() {
  if (!values.output)
    throw new Error('Informe --output com a pasta de destino.');
  const directory = resolve(values.output);
  const database =
    values.database ?? process.env.MYSQL_DATABASE ?? 'bispo_ballet';
  if (!/^[a-zA-Z0-9_]+$/.test(database))
    throw new Error('Nome de banco inválido.');
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const suffix = randomBytes(6).toString('hex');
  const timestamp = new Date().toISOString().slice(0, 19).replaceAll(':', '');
  const archive = join(
    directory,
    `${database}-${timestamp}-${suffix}.mysql-backup.sql`,
  );
  const destination = openSync(archive, 'wx', 0o600);
  try {
    mysql(
      'mariadb-dump',
      [
        '--single-transaction',
        '--hex-blob',
        '--default-character-set=utf8mb4',
        database,
      ],
      ['ignore', destination, 'pipe'],
    );
  } finally {
    closeSync(destination);
  }
  if (!statSync(archive).size)
    throw new Error('O arquivo de backup ficou vazio.');
  if (values.verify) {
    const restoreDb = 'bispo_restore_' + suffix;
    mysql('mariadb', [
      '-e',
      `CREATE DATABASE \`${restoreDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    ]);
    try {
      const source = openSync(archive, 'r');
      try {
        mysql('mariadb', [restoreDb], [source, 'ignore', 'pipe']);
      } finally {
        closeSync(source);
      }
      const count = mysql('mariadb', [
        '-Nse',
        "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ('Student','Enrollment','Charge','_prisma_migrations')",
        restoreDb,
      ]);
      if (count !== '4')
        throw new Error('A restauração está sem tabelas da aplicação.');
      console.info('Restauração validada em banco temporário.');
    } finally {
      mysql('mariadb', ['-e', `DROP DATABASE \`${restoreDb}\``]);
    }
  }
  console.info(archive);
}

try {
  backup();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
