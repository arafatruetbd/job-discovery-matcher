import { CollectorRunsDatabaseService } from '@job-matcher/database';
import type { WorkerRuntimeConfig } from '../worker-config.js';
import { SourceSchedulerService } from './source-scheduler.service.js';

const config: WorkerRuntimeConfig = {
  WORKER_ENABLED: true,
  WORKER_POLL_INTERVAL_MS: 1000,
  WORKER_SOURCE_CONCURRENCY: 2,
  WORKER_JOB_CONCURRENCY: 5,
  WORKER_AI_CONCURRENCY: 2,
  WORKER_HEARTBEAT_INTERVAL_MS: 1000,
  ABANDONED_RUN_TIMEOUT_MINUTES: 30,
  WORKER_ABANDONED_RUN_AFTER_MS: 1_800_000,
  WORKER_SHUTDOWN_TIMEOUT_MS: 1000,
  SCHEDULER_ENABLED: true,
  SCHEDULER_SCAN_INTERVAL_MS: 1000,
  DEFAULT_COLLECTION_CRON: '0 */6 * * *',
  COLLECTION_TIMEZONE: 'UTC',
};

describe('SourceSchedulerService', () => {
  it('triggers collection at the configured cron interval with a mock clock', async () => {
    const database = createDatabase([
      { id: 'source-1', schedule: null },
      { id: 'source-2', schedule: null },
    ]);

    await new SourceSchedulerService(database, config).scanOnce(
      new Date('2026-06-21T12:00:30.000Z'),
    );

    expect(database.queueScheduledRunIfAbsent).toHaveBeenCalledTimes(2);
    expect(database.queueScheduledRunIfAbsent).toHaveBeenCalledWith(
      'source-1',
      new Date('2026-06-21T12:00:00.000Z'),
    );
  });

  it('does not schedule sources when neither a source nor default schedule exists', async () => {
    const database = createDatabase([{ id: 'manual-only', schedule: null }]);

    await new SourceSchedulerService(database, { ...config, DEFAULT_COLLECTION_CRON: '' }).scanOnce(
      new Date('2026-06-21T12:00:00.000Z'),
    );

    expect(database.queueScheduledRunIfAbsent).not.toHaveBeenCalled();
  });

  it('uses a source schedule instead of the default schedule', async () => {
    const database = createDatabase([{ id: 'custom-source', schedule: '15 * * * *' }]);

    await new SourceSchedulerService(database, config).scanOnce(
      new Date('2026-06-21T12:00:00.000Z'),
    );
    await new SourceSchedulerService(database, config).scanOnce(
      new Date('2026-06-21T12:15:00.000Z'),
    );

    expect(database.queueScheduledRunIfAbsent).toHaveBeenCalledTimes(1);
    expect(database.queueScheduledRunIfAbsent).toHaveBeenCalledWith(
      'custom-source',
      new Date('2026-06-21T12:15:00.000Z'),
    );
  });
});

function createDatabase(
  sources: Array<{ id: string; schedule: string | null }>,
): jest.Mocked<CollectorRunsDatabaseService> {
  return {
    listSchedulableSources: jest.fn().mockResolvedValue(sources),
    queueScheduledRunIfAbsent: jest.fn().mockResolvedValue(null),
  } as unknown as jest.Mocked<CollectorRunsDatabaseService>;
}
