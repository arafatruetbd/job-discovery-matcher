import { JobPersistenceDatabaseService } from '@job-matcher/database';
import { calculateMatch, SCORING_VERSION } from '@job-matcher/shared';
import { Injectable, Logger } from '@nestjs/common';

export type MatchingOutcome = 'MATCHED' | 'SKIPPED';

@Injectable()
export class MatchingService {
  private readonly logger = new Logger(MatchingService.name);

  constructor(private readonly database: JobPersistenceDatabaseService) {}

  async calculateForJob(jobId: string): Promise<MatchingOutcome> {
    const input = await this.database.getMatchingInputForJob(jobId);
    if (!input) {
      return 'SKIPPED';
    }

    await this.database.upsertJobMatch(calculateMatch(input.profile, input.analysis));
    return 'MATCHED';
  }

  async recalculateNextStaleMatch(): Promise<MatchingOutcome> {
    const jobId = await this.database.findNextMatchCandidateJobId(SCORING_VERSION);
    if (!jobId) {
      return 'SKIPPED';
    }

    const outcome = await this.calculateForJob(jobId);
    if (outcome === 'MATCHED') {
      this.logger.debug(`Recalculated match for job ${jobId}.`);
    }
    return outcome;
  }
}
