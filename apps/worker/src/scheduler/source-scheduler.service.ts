import { CollectorRunsDatabaseService } from '@job-matcher/database';
import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { WORKER_CONFIG, type WorkerRuntimeConfig } from '../worker-config.js';
import { isCronDue, truncateToMinute } from './cron.js';

@Injectable()
export class SourceSchedulerService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(SourceSchedulerService.name);
  private timer: NodeJS.Timeout | null = null;
  private scanning = false;

  constructor(
    private readonly database: CollectorRunsDatabaseService,
    @Inject(WORKER_CONFIG) private readonly config: WorkerRuntimeConfig,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.config.SCHEDULER_ENABLED) return;

    void this.scanOnce();
    this.timer = setInterval(() => void this.scanOnce(), this.config.SCHEDULER_SCAN_INTERVAL_MS);
  }

  onApplicationShutdown(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async scanOnce(now = new Date()): Promise<void> {
    if (this.scanning) return;

    this.scanning = true;
    try {
      const sources = await this.database.listSchedulableSources();
      const scheduledMinute = truncateToMinute(now);

      await Promise.allSettled(
        sources.map(async (source) => {
          const schedule = source.schedule ?? this.config.DEFAULT_COLLECTION_CRON;
          if (!schedule || !isCronDue(schedule, now, this.config.COLLECTION_TIMEZONE)) return;

          await this.database.queueScheduledRunIfAbsent(source.id, scheduledMinute);
        }),
      );
    } catch (error) {
      this.logger.error(
        'Scheduled collection scan failed.',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.scanning = false;
    }
  }
}
