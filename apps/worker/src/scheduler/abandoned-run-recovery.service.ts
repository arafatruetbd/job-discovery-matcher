import { CollectorRunsDatabaseService } from '@job-matcher/database';
import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { WORKER_CONFIG, type WorkerRuntimeConfig } from '../worker-config.js';

@Injectable()
export class AbandonedRunRecoveryService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(AbandonedRunRecoveryService.name);
  private timer: NodeJS.Timeout | null = null;
  private recovering = false;

  constructor(
    private readonly database: CollectorRunsDatabaseService,
    @Inject(WORKER_CONFIG) private readonly config: WorkerRuntimeConfig,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.config.WORKER_ENABLED) return;

    void this.recoverOnce();
    this.timer = setInterval(() => void this.recoverOnce(), this.config.WORKER_POLL_INTERVAL_MS);
  }

  onApplicationShutdown(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async recoverOnce(): Promise<number> {
    if (this.recovering) return 0;

    this.recovering = true;
    try {
      const recovered = await this.database.recoverAbandonedRuns(
        this.config.WORKER_ABANDONED_RUN_AFTER_MS,
      );
      if (recovered > 0) {
        this.logger.warn(`Recovered ${recovered} abandoned collector run(s).`);
      }
      return recovered;
    } catch (error) {
      this.logger.error(
        'Abandoned-run recovery failed.',
        error instanceof Error ? error.stack : undefined,
      );
      return 0;
    } finally {
      this.recovering = false;
    }
  }
}
