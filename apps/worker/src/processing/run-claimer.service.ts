import { CollectorRunsDatabaseService, type ClaimedCollectorRun } from '@job-matcher/database';
import { Injectable } from '@nestjs/common';

@Injectable()
export class RunClaimerService {
  constructor(private readonly database: CollectorRunsDatabaseService) {}

  async claimNextPendingRun(): Promise<ClaimedCollectorRun | null> {
    return this.database.claimNextPendingRun();
  }
}
