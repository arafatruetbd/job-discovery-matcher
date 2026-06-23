import { CollectorRunsDatabaseService } from '@job-matcher/database';
import type { WorkerRuntimeConfig } from '../worker-config.js';
import { AbandonedRunRecoveryService } from './abandoned-run-recovery.service.js';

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
  DEFAULT_COLLECTION_CRON: '',
  COLLECTION_TIMEZONE: 'UTC',
};

describe('AbandonedRunRecoveryService', () => {
  it('recovers abandoned runs using the configured timeout', async () => {
    const database = {
      recoverAbandonedRuns: jest.fn().mockResolvedValue(1),
    } as unknown as jest.Mocked<CollectorRunsDatabaseService>;

    await expect(new AbandonedRunRecoveryService(database, config).recoverOnce()).resolves.toBe(1);

    expect(database.recoverAbandonedRuns).toHaveBeenCalledWith(1_800_000);
  });
});
