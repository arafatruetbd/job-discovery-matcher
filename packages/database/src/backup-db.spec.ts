import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const hasBash = (() => {
  if (process.platform === 'win32') return false;

  try {
    execSync('bash -c "echo ok"', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();

const describeIfBash = hasBash ? describe : describe.skip;

describeIfBash('Database Backup Script', () => {
  const toBashPath = (p: string) => {
    if (process.platform !== 'win32') return p;

    try {
      return execSync(`bash -c "cygpath -u '${p.replace(/\\/g, '/')}'"`, {
        encoding: 'utf8',
      }).trim();
    } catch {
      return p.replace(/\\/g, '/').replace(/^([A-Za-z]):/, (_, drive) => `/${drive.toLowerCase()}`);
    }
  };

  const sandboxDir = path.resolve(__dirname, 'backup-sandbox');
  const binDir = path.join(sandboxDir, 'bin');
  const backupsDir = path.join(sandboxDir, 'backups');

  const scriptPath = path.resolve(__dirname, '../../scripts/backup-db.sh');

  beforeAll(() => {
    // Create sandbox directories using native OS paths
    fs.mkdirSync(sandboxDir, { recursive: true });
    fs.mkdirSync(binDir, { recursive: true });
    fs.mkdirSync(backupsDir, { recursive: true });

    const pgDumpPath = path.join(binDir, 'pg_dump');
    fs.writeFileSync(
      pgDumpPath,
      '#!/bin/sh\n' +
        'echo "-- PostgreSQL database dump"\n' +
        'echo "-- Mock PostgreSQL Dump Data"\n' +
        'echo "CREATE TABLE backup_smoke_test (id integer);"\n' +
        'exit 0\n',
    );

    execSync(`bash -c "chmod +x '${toBashPath(pgDumpPath)}'"`);
  });

  afterAll(() => {
    // Clean up sandbox
    if (fs.existsSync(sandboxDir)) {
      fs.rmSync(sandboxDir, { recursive: true, force: true });
    }
  });

  beforeEach(() => {
    // Clean backups folder before each test
    const files = fs.readdirSync(backupsDir);
    for (const file of files) {
      fs.unlinkSync(path.join(backupsDir, file));
    }
  });

  it('successfully creates a PostgreSQL backup file', () => {
    const envCmd = [
      `BACKUP_DIR='${toBashPath(backupsDir)}'`,
      `POSTGRES_DB='testdb'`,
      `POSTGRES_USER='testuser'`,
      `POSTGRES_PASSWORD='testpassword'`,
      `KEEP_DAYS='7'`,
      `USE_DOCKER='false'`,
      `PATH='${toBashPath(binDir)}:$PATH'`,
    ].join(' ');

    execSync(`bash -c "${envCmd} bash '${toBashPath(scriptPath)}' --no-docker"`, {
      stdio: 'pipe',
    });

    // Verify backup file creation
    const files = fs.readdirSync(backupsDir);
    expect(files.length).toBe(1);
    expect(files[0]).toMatch(/^backup_testdb_\d{8}_\d{6}\.sql$/);

    // Check backup file content
    const backupFilePath = path.join(backupsDir, files[0]);
    const content = fs.readFileSync(backupFilePath, 'utf8');
    expect(content).toContain('-- PostgreSQL database dump');
    expect(content).toContain('-- Mock PostgreSQL Dump Data');
    expect(content).toContain('CREATE TABLE backup_smoke_test');
  });

  it('correctly rotates out backups older than configured KEEP_DAYS', () => {
    // Create 3 dummy backup files with different timestamps
    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;

    // File 1: Fresh backup (0 days old)
    const freshFile = path.join(backupsDir, 'backup_testdb2_20260621_120000.sql');
    fs.writeFileSync(freshFile, '-- Fresh');

    // File 2: Borderline backup (1 day old)
    const midFile = path.join(backupsDir, 'backup_testdb2_20260620_120000.sql');
    fs.writeFileSync(midFile, '-- Mid');
    fs.utimesSync(midFile, new Date(now - 1 * oneDay), new Date(now - 1 * oneDay));

    // File 3: Old backup to be deleted (3 days old)
    const oldFile = path.join(backupsDir, 'backup_testdb2_20260618_120000.sql');
    fs.writeFileSync(oldFile, '-- Old');
    fs.utimesSync(oldFile, new Date(now - 3 * oneDay), new Date(now - 3 * oneDay));

    const envCmd = [
      `BACKUP_DIR='${toBashPath(backupsDir)}'`,
      `POSTGRES_DB='testdb2'`,
      `POSTGRES_USER='testuser'`,
      `POSTGRES_PASSWORD='testpassword'`,
      `KEEP_DAYS='2'`,
      `USE_DOCKER='false'`,
      `PATH='${toBashPath(binDir)}:$PATH'`,
    ].join(' ');

    execSync(`bash -c "${envCmd} bash '${toBashPath(scriptPath)}' --no-docker"`, {
      stdio: 'pipe',
    });

    // Verify rotation
    const files = fs.readdirSync(backupsDir);

    // We expect: freshFile, midFile, and the newly generated backup file.
    // oldFile should have been deleted.
    expect(files.length).toBe(3);
    expect(files.find((f) => f.includes('20260618'))).toBeUndefined(); // Deleted
    expect(files.find((f) => f.includes('20260620'))).toBeDefined(); // Retained
    expect(files.find((f) => f.includes('20260621'))).toBeDefined(); // Retained
  });
});
