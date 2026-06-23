import { JobsService } from '../jobs/jobs.service.js';
import { DashboardController } from './dashboard.controller.js';

describe('DashboardController', () => {
  it('returns dashboard summary from jobs service', async () => {
    const getDashboardSummary = jest.fn().mockResolvedValue({
      profileConfigured: true,
      counts: {
        activeJobs: 2,
        newJobsLast24Hours: 1,
        strongMatches: 1,
        savedJobs: 1,
        hiddenJobs: 0,
        notAnalyzedJobs: 0,
      },
      latestCollectionRun: null,
    });
    const controller = new DashboardController({ getDashboardSummary } as unknown as JobsService);

    await expect(controller.getSummary()).resolves.toMatchObject({
      profileConfigured: true,
      counts: { activeJobs: 2, strongMatches: 1 },
    });
    expect(getDashboardSummary).toHaveBeenCalledTimes(1);
  });
});
