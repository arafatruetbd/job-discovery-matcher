import type { JobPersistenceDatabaseService } from '@job-matcher/database';
import type { RawJob } from '@job-matcher/shared';
import type { RequirementAnalysisService } from '../analysis/requirement-analysis.service.js';
import type { MatchingService } from '../matching/matching.service.js';
import { JobProcessingService } from './job-processing.service.js';

const firstRawJob: RawJob = {
  sourceId: '8c52cb13-f1d5-493c-bd9a-826dfa64ffda',
  externalJobId: '101',
  title: 'Backend Engineer',
  companyName: 'Example GmbH',
  locationText: 'Berlin',
  descriptionHtml: '<p>German C1 required. TypeScript required.</p>',
  descriptionText: 'German C1 required. TypeScript required.',
  salaryText: null,
  originalUrl: 'https://boards.greenhouse.io/example/jobs/101',
  canonicalUrl: 'https://boards.greenhouse.io/example/jobs/101',
  publishedAt: null,
  expiresAt: null,
  rawPayload: { id: 101 },
};

const secondRawJob: RawJob = {
  ...firstRawJob,
  externalJobId: '102',
  title: 'Frontend Engineer',
  originalUrl: 'https://boards.greenhouse.io/example/jobs/102',
  canonicalUrl: 'https://boards.greenhouse.io/example/jobs/102',
  rawPayload: { id: 102 },
};

describe('JobProcessingService analysis integration', () => {
  it('continues to the next job when one analysis fails', async () => {
    const database = {
      upsertCollectedJob: jest
        .fn()
        .mockResolvedValueOnce({
          jobId: 'job-1',
          created: true,
          updated: false,
          duplicate: false,
          contentChanged: true,
        })
        .mockResolvedValueOnce({
          jobId: 'job-2',
          created: true,
          updated: false,
          duplicate: false,
          contentChanged: true,
        }),
      recordProcessingError: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<JobPersistenceDatabaseService>;
    const analysis = {
      analyzeChangedJob: jest
        .fn()
        .mockResolvedValueOnce('FAILED')
        .mockResolvedValueOnce('COMPLETED'),
      markNotRequired: jest.fn(),
    } as unknown as jest.Mocked<RequirementAnalysisService>;
    const matching = {
      calculateForJob: jest.fn().mockResolvedValue('MATCHED'),
    } as unknown as jest.Mocked<MatchingService>;

    const result = await new JobProcessingService(database, analysis, matching).process('run-1', [
      firstRawJob,
      secondRawJob,
    ]);

    expect(result.jobsCreated).toBe(2);
    expect(result.jobsSkipped).toBe(0);
    expect(result.analysisFailures).toBe(1);
    expect(analysis.analyzeChangedJob).toHaveBeenCalledTimes(2);
    expect(analysis.analyzeChangedJob).toHaveBeenNthCalledWith(2, 'job-2');
    expect(matching.calculateForJob).toHaveBeenCalledTimes(1);
    expect(matching.calculateForJob).toHaveBeenCalledWith('job-2');
    expect(database.recordProcessingError).toHaveBeenCalledWith(
      expect.objectContaining({
        stage: 'ANALYSIS',
        externalJobId: '101',
      }),
    );
  });
});
