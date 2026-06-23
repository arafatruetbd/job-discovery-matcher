import type { ClaimedCollectorRun } from '@job-matcher/database';
import { MatchingService } from '../matching/matching.service.js';
import { CollectorRunProcessorService } from '../processing/collector-run-processor.service.js';
import { RunClaimerService } from '../processing/run-claimer.service.js';
import type { WorkerRuntimeConfig } from '../worker-config.js';
import { CollectorRunPollerService } from './collector-run-poller.service.js';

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

describe('CollectorRunPollerService', () => {
  it('respects the source concurrency limit while processing runs', async () => {
    const runs = [createRun('run-1'), createRun('run-2'), createRun('run-3')];
    const claimer = {
      claimNextPendingRun: jest
        .fn()
        .mockResolvedValueOnce(runs[0])
        .mockResolvedValueOnce(runs[1])
        .mockResolvedValueOnce(runs[2]),
    } as unknown as jest.Mocked<RunClaimerService>;
    const processor = {
      process: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<CollectorRunProcessorService>;
    const matching = {
      recalculateNextStaleMatch: jest.fn(),
    } as unknown as jest.Mocked<MatchingService>;

    await new CollectorRunPollerService(claimer, processor, matching, config).pollOnce();

    expect(claimer.claimNextPendingRun).toHaveBeenCalledTimes(2);
    expect(processor.process).toHaveBeenCalledTimes(2);
    expect(processor.process).toHaveBeenNthCalledWith(1, runs[0]);
    expect(processor.process).toHaveBeenNthCalledWith(2, runs[1]);
  });

  it('does not cancel other source runs when one source fails', async () => {
    const runs = [createRun('failed-run'), createRun('successful-run')];
    const claimer = {
      claimNextPendingRun: jest.fn().mockResolvedValueOnce(runs[0]).mockResolvedValueOnce(runs[1]),
    } as unknown as jest.Mocked<RunClaimerService>;
    const processor = {
      process: jest
        .fn()
        .mockRejectedValueOnce(new Error('source failed'))
        .mockResolvedValueOnce(undefined),
    } as unknown as jest.Mocked<CollectorRunProcessorService>;
    const matching = {
      recalculateNextStaleMatch: jest.fn(),
    } as unknown as jest.Mocked<MatchingService>;

    await new CollectorRunPollerService(claimer, processor, matching, config).pollOnce();

    expect(processor.process).toHaveBeenCalledWith(runs[0]);
    expect(processor.process).toHaveBeenCalledWith(runs[1]);
  });
});

function createRun(id: string): ClaimedCollectorRun {
  return {
    id,
    sourceId: `${id}-source`,
    sourceName: id,
    sourceType: 'GREENHOUSE',
    baseUrl: null,
    configuration: {},
  };
}
