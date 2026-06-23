import { calculateMatch } from '@job-matcher/shared';
import type { JobPersistenceDatabaseService } from '@job-matcher/database';
import { MatchingService } from './matching.service';

jest.mock('@job-matcher/shared', () => {
  const actual = jest.requireActual('@job-matcher/shared');
  return {
    ...actual,
    calculateMatch: jest.fn(),
  };
});

describe('MatchingService', () => {
  it('recalculates stale matches asynchronously through the worker path', async () => {
    const match = {
      jobId: 'job-1',
      profileId: 'profile-1',
      overallScore: 80,
      recommendation: 'GOOD_MATCH',
    };
    const database = {
      findNextMatchCandidateJobId: jest.fn().mockResolvedValue('job-1'),
      getMatchingInputForJob: jest.fn().mockResolvedValue({
        profile: { id: 'profile-1' },
        analysis: { jobId: 'job-1' },
      }),
      upsertJobMatch: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<JobPersistenceDatabaseService>;
    jest.mocked(calculateMatch).mockReturnValue(match as ReturnType<typeof calculateMatch>);

    await expect(new MatchingService(database).recalculateNextStaleMatch()).resolves.toBe(
      'MATCHED',
    );

    expect(database.findNextMatchCandidateJobId).toHaveBeenCalledTimes(1);
    expect(database.upsertJobMatch).toHaveBeenCalledWith(match);
  });
});
