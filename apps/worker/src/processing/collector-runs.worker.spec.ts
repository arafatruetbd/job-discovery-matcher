import { CollectorRunsDatabaseService } from '@job-matcher/database';
import { RunClaimerService } from './run-claimer.service.js';

describe('RunClaimerService', () => {
  it('claims the next pending collector run through the database service', async () => {
    const claimedRun = {
      id: '99b6d0f7-6312-4ef3-bb3d-ece99788e503',
      sourceId: '8c52cb13-f1d5-493c-bd9a-826dfa64ffda',
      sourceName: 'Example Greenhouse Board',
      sourceType: 'GREENHOUSE' as const,
      baseUrl: null,
      configuration: { boardToken: 'example' },
    };
    const database = {
      claimNextPendingRun: jest.fn().mockResolvedValue(claimedRun),
    } as unknown as CollectorRunsDatabaseService;

    await expect(new RunClaimerService(database).claimNextPendingRun()).resolves.toBe(claimedRun);
    expect(database.claimNextPendingRun).toHaveBeenCalledTimes(1);
  });
});
