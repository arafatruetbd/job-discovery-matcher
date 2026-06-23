import { CollectorRunsDatabaseService, type ClaimedCollectorRun } from '@job-matcher/database';
import type { JobCollector } from '@job-matcher/shared';
import { CollectorRegistryService } from '../collectors/collector-registry.service.js';
import { CollectorRunProcessorService } from './collector-run-processor.service.js';
import { JobProcessingService } from './job-processing.service.js';

const run: ClaimedCollectorRun = {
  id: '99b6d0f7-6312-4ef3-bb3d-ece99788e503',
  sourceId: '8c52cb13-f1d5-493c-bd9a-826dfa64ffda',
  sourceName: 'Example Greenhouse Board',
  sourceType: 'GREENHOUSE',
  baseUrl: null,
  configuration: {
    boardToken: 'example',
    requestTimeoutMs: 1234,
    maxRetries: 1,
    requestDelayMs: 0,
  },
};

describe('CollectorRunProcessorService', () => {
  it('runs the Greenhouse collector through the worker pipeline and records discovered jobs', async () => {
    const rawJobs = [
      {
        sourceId: run.sourceId,
        externalJobId: '101',
        title: 'Backend Engineer',
        companyName: 'Example GmbH',
        locationText: 'Berlin',
        descriptionHtml: '<p>Build APIs.</p>',
        descriptionText: 'Build APIs.',
        salaryText: null,
        originalUrl: 'https://boards.greenhouse.io/example/jobs/101',
        canonicalUrl: 'https://boards.greenhouse.io/example/jobs/101',
        publishedAt: null,
        expiresAt: null,
        rawPayload: { id: 101 },
      },
    ];
    const collector: jest.Mocked<JobCollector> = {
      type: 'GREENHOUSE',
      validateConfiguration: jest.fn().mockResolvedValue({ valid: true, errors: [] }),
      collect: jest.fn().mockResolvedValue(rawJobs),
    };
    const registry = {
      get: jest.fn().mockReturnValue(collector),
    } as unknown as CollectorRegistryService;
    const database = {
      completeRun: jest.fn().mockResolvedValue(undefined),
    } as unknown as CollectorRunsDatabaseService;
    const processing = {
      process: jest.fn().mockResolvedValue({
        jobsDiscovered: 1,
        jobsCreated: 1,
        jobsUpdated: 0,
        duplicatesDetected: 0,
        jobsSkipped: 0,
        analysisFailures: 0,
        errors: [],
      }),
    } as unknown as JobProcessingService;

    await new CollectorRunProcessorService(database, registry, processing).process(run);

    expect(collector.collect).toHaveBeenCalledWith(
      {
        id: run.sourceId,
        name: run.sourceName,
        type: run.sourceType,
        baseUrl: null,
        configuration: run.configuration,
      },
      expect.objectContaining({
        collectorRunId: run.id,
        sourceId: run.sourceId,
        requestTimeoutMs: 1234,
        maxRetries: 1,
        requestDelayMs: 0,
        signal: expect.any(AbortSignal),
      }),
    );
    expect(processing.process).toHaveBeenCalledWith(run.id, rawJobs);
    expect(database.completeRun).toHaveBeenCalledWith(
      run.id,
      'COMPLETED',
      {
        jobsDiscovered: 1,
        jobsCreated: 1,
        jobsUpdated: 0,
        duplicatesDetected: 0,
        jobsSkipped: 0,
        analysisFailures: 0,
        errors: [],
      },
      null,
    );
  });

  it('marks the run PARTIAL when processing skips a job', async () => {
    const collector: jest.Mocked<JobCollector> = {
      type: 'GREENHOUSE',
      validateConfiguration: jest.fn().mockResolvedValue({ valid: true, errors: [] }),
      collect: jest.fn().mockResolvedValue([]),
    };
    const registry = {
      get: jest.fn().mockReturnValue(collector),
    } as unknown as CollectorRegistryService;
    const database = {
      completeRun: jest.fn().mockResolvedValue(undefined),
    } as unknown as CollectorRunsDatabaseService;
    const processing = {
      process: jest.fn().mockResolvedValue({
        jobsDiscovered: 1,
        jobsCreated: 0,
        jobsUpdated: 0,
        duplicatesDetected: 0,
        jobsSkipped: 1,
        analysisFailures: 0,
        errors: [],
      }),
    } as unknown as JobProcessingService;

    await new CollectorRunProcessorService(database, registry, processing).process(run);

    expect(database.completeRun).toHaveBeenCalledWith(
      run.id,
      'PARTIAL',
      {
        jobsDiscovered: 1,
        jobsCreated: 0,
        jobsUpdated: 0,
        duplicatesDetected: 0,
        jobsSkipped: 1,
        analysisFailures: 0,
        errors: [],
      },
      '1 job(s) failed processing.',
    );
  });
});
