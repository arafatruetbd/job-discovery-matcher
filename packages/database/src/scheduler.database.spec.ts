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

async function createSource(
  name: string,
  enabled: boolean,
  schedule: string | null,
): Promise<string> {
  const result = await pool.query<{ id: string }>(
    `
      INSERT INTO job_sources (name, type, base_url, enabled, schedule, configuration)
      VALUES ($1, 'GREENHOUSE', 'https://boards.greenhouse.io/example', $2, $3, '{"boardToken":"example"}'::jsonb)
      RETURNING id
    `,
    [name, enabled, schedule],
  );
  return result.rows[0].id;
}

describe('scheduled collector runs', () => {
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

  it('lists only enabled sources for scheduling', async () => {
    const enabledSourceId = await createSource('Enabled Source', true, '0 */6 * * *');
    await createSource('Disabled Source', false, '0 */6 * * *');

    await expect(service.listSchedulableSources()).resolves.toEqual([
      { id: enabledSourceId, schedule: '0 */6 * * *' },
    ]);
  });

  it('queues a scheduled run once for a due source minute', async () => {
    const sourceId = await createSource('Scheduled Source', true, '0 */6 * * *');
    const scheduledMinute = new Date('2026-06-21T12:00:00.000Z');

    const first = await service.queueScheduledRunIfAbsent(sourceId, scheduledMinute);
    const second = await service.queueScheduledRunIfAbsent(sourceId, scheduledMinute);

    expect(first).toMatchObject({ sourceId, triggerType: 'SCHEDULED', status: 'PENDING' });
    expect(second).toBeNull();
    const runs = await pool.query<{ count: string }>(
      "SELECT COUNT(*)::TEXT AS count FROM collector_runs WHERE trigger_type = 'SCHEDULED'",
    );
    expect(runs.rows[0].count).toBe('1');
  });

  it('does not queue a scheduled run for a disabled source', async () => {
    const sourceId = await createSource('Disabled Source', false, '0 */6 * * *');

    await expect(
      service.queueScheduledRunIfAbsent(sourceId, new Date('2026-06-21T12:00:00.000Z')),
    ).resolves.toBeNull();
  });
});
