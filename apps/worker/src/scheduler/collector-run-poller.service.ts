import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { MatchingService } from '../matching/matching.service.js';
import { CollectorRunProcessorService } from '../processing/collector-run-processor.service.js';
import { RunClaimerService } from '../processing/run-claimer.service.js';
import { WORKER_CONFIG, type WorkerRuntimeConfig } from '../worker-config.js';

@Injectable()
export class CollectorRunPollerService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(CollectorRunPollerService.name);
  private timer: NodeJS.Timeout | null = null;
  private polling = false;

  constructor(
    private readonly claimer: RunClaimerService,
    private readonly processor: CollectorRunProcessorService,
    private readonly matching: MatchingService,
    @Inject(WORKER_CONFIG) private readonly config: WorkerRuntimeConfig,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.config.WORKER_ENABLED) return;

    this.timer = setInterval(() => void this.pollOnce(), this.config.WORKER_POLL_INTERVAL_MS);
  }

  onApplicationShutdown(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async pollOnce(): Promise<void> {
    if (this.polling) {
      return;
    }

    this.polling = true;
    try {
      const runs = [];
      for (let index = 0; index < this.config.WORKER_SOURCE_CONCURRENCY; index += 1) {
        const run = await this.claimer.claimNextPendingRun();
        if (!run) break;
        runs.push(run);
      }

      if (runs.length === 0) {
        await this.matching.recalculateNextStaleMatch();
        return;
      }

      const results = await Promise.allSettled(runs.map((run) => this.processor.process(run)));
      for (const result of results) {
        if (result.status === 'rejected') {
          const error: unknown = result.reason;
          this.logger.error(
            'Collector run processing failed outside normal run handling.',
            error instanceof Error ? error.stack : undefined,
          );
        }
      }
    } catch (error) {
      this.logger.error(
        'Collector run polling failed.',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.polling = false;
    }
  }
}
