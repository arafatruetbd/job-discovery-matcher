import net from 'node:net';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';

const DEFAULT_TEST_DATABASE_URL =
  'postgresql://jobmatcher_test:jobmatcher_test@localhost:5433/jobmatcher_test';

loadDotEnvTest();

const databaseUrl = process.env.DATABASE_URL ?? DEFAULT_TEST_DATABASE_URL;
process.env.DATABASE_URL = databaseUrl;
process.env.NODE_ENV = process.env.NODE_ENV ?? 'test';
process.env.AI_ENABLED = process.env.AI_ENABLED ?? 'false';
process.env.SCHEDULER_ENABLED = process.env.SCHEDULER_ENABLED ?? 'false';
process.env.LOG_LEVEL = process.env.LOG_LEVEL ?? 'error';

const parsedDatabaseUrl = parseAndValidateDatabaseUrl(databaseUrl);

await waitForPort(parsedDatabaseUrl.hostname, parsedDatabaseUrl.port);

await run('pnpm', ['--filter', '@job-matcher/database', 'db:migrate']);
await run('pnpm', ['--filter', '@job-matcher/database', 'test']);
await run('pnpm', ['--filter', '@job-matcher/api', 'test']);

function loadDotEnvTest() {
  let contents;
  try {
    contents = readFileSync('.env.test', 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') {
      return;
    }
    throw error;
  }

  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    const separatorIndex = trimmed.indexOf('=');
    if (separatorIndex === -1) {
      continue;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim().replace(/^['"]|['"]$/g, '');
    process.env[key] ??= value;
  }
}

function parseAndValidateDatabaseUrl(connectionString) {
  let url;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL.');
  }

  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw new Error('DATABASE_URL must use the postgres:// or postgresql:// protocol.');
  }

  const localHosts = new Set(['localhost', '127.0.0.1', '::1']);
  if (!localHosts.has(url.hostname)) {
    throw new Error(
      `Refusing to run integration tests against non-local database host "${url.hostname}".`,
    );
  }

  const databaseName = url.pathname.replace(/^\//, '');
  if (!url.username.toLowerCase().includes('test') || !databaseName.toLowerCase().includes('test')) {
    throw new Error(
      'Refusing to run integration tests unless DATABASE_URL user and database name include "test".',
    );
  }

  return {
    hostname: url.hostname,
    port: Number(url.port || 5432),
  };
}

async function waitForPort(host, port) {
  const timeoutMs = 2000;

  try {
    await new Promise((resolve, reject) => {
      const socket = net.createConnection({ host, port });
      socket.setTimeout(timeoutMs);
      socket.once('connect', () => {
        socket.end();
        resolve();
      });
      socket.once('timeout', () => {
        socket.destroy();
        reject(new Error('timeout'));
      });
      socket.once('error', reject);
    });
  } catch {
    throw new Error(
      [
        `Test PostgreSQL is not reachable at ${host}:${port}.`,
        'Start the isolated test database with:',
        '  docker compose -f docker-compose.test.yml up -d postgres-test',
        'Then rerun:',
        '  pnpm test:integration',
      ].join('\n'),
    );
  }
}

async function run(command, args) {
  await new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      env: process.env,
      shell: process.platform === 'win32',
      stdio: 'inherit',
    });

    child.once('error', reject);
    child.once('exit', (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`${command} ${args.join(' ')} failed with exit code ${code}.`));
    });
  });
}
