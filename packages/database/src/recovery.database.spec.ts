import pg from 'pg';
import { CollectorRunsDatabaseService } from './index';

const databaseUrl =
  process.env.DATABASE_URL ??
  'postgresql://jobmatcher_test:jobmatcher_test@localhost:5433/jobmatcher_test';

const pool = new pg.Pool({ connectionString: databaseUrl });
const service = new CollectorRunsDatabaseService(databaseUrl);

async function resetDatabase(): Promise<void> {
  await pool.query(`
    TRUNCATE TABLE
      collector_run_errors,
      collector_runs,
      job_matches,
      job_analyses,
      job_source_references,
      jobs,
      companies,
      job_sources,
      profile_skills,
      candidate_profiles
    RESTART IDENTITY CASCADE
  `);
}

async function createSource(): Promise<string> {
  const result = await pool.query<{ id: string }>(
    `
      INSERT INTO job_sources (name, type, base_url, enabled, configuration)
      VALUES ('Recovery Source', 'GREENHOUSE', 'https://boards.greenhouse.io/example', true, '{"boardToken":"example"}'::jsonb)
      RETURNING id
    `,
  );
  return result.rows[0].id;
}

describe('abandoned collector-run recovery', () => {
  beforeAll(async () => {
    await pool.query('SELECT 1');
  });

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await resetDatabase();
    await service.close();
    await pool.end();
  });

  it('marks stale RUNNING runs as FAILED with an error message', async () => {
    const sourceId = await createSource();
    const staleRun = await pool.query<{ id: string }>(
      `
        INSERT INTO collector_runs (source_id, trigger_type, status, started_at, heartbeat_at)
        VALUES ($1, 'MANUAL', 'RUNNING', CURRENT_TIMESTAMP - INTERVAL '45 minutes', CURRENT_TIMESTAMP - INTERVAL '45 minutes')
        RETURNING id
      `,
      [sourceId],
    );

    await expect(service.recoverAbandonedRuns(30 * 60_000)).resolves.toBe(1);

    const run = await pool.query<{ status: string; error_summary: string | null }>(
      'SELECT status, error_summary FROM collector_runs WHERE id = $1',
      [staleRun.rows[0].id],
    );
    expect(run.rows[0].status).toBe('FAILED');
    expect(run.rows[0].error_summary).toContain('worker heartbeat was stale');

    const errors = await pool.query<{ error_code: string; retryable: boolean }>(
      'SELECT error_code, retryable FROM collector_run_errors WHERE collector_run_id = $1',
      [staleRun.rows[0].id],
    );
    expect(errors.rows).toEqual([{ error_code: 'RUN_ABANDONED', retryable: true }]);
  });

  it('leaves fresh RUNNING runs untouched', async () => {
    const sourceId = await createSource();
    await pool.query(
      `
        INSERT INTO collector_runs (source_id, trigger_type, status, started_at, heartbeat_at)
        VALUES ($1, 'MANUAL', 'RUNNING', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `,
      [sourceId],
    );

    await expect(service.recoverAbandonedRuns(30 * 60_000)).resolves.toBe(0);

    const runs = await pool.query<{ status: string }>('SELECT status FROM collector_runs');
    expect(runs.rows).toEqual([{ status: 'RUNNING' }]);
  });
});
