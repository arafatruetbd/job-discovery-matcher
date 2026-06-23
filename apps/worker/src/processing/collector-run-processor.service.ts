import { CollectorRunsDatabaseService, type ClaimedCollectorRun } from '@job-matcher/database';
import { CollectorError, type CollectorContext, type JobSourceConfig } from '@job-matcher/shared';
import { Injectable, Logger } from '@nestjs/common';
import { CollectorRegistryService } from '../collectors/collector-registry.service.js';
import { JobProcessingService } from './job-processing.service.js';

@Injectable()
export class CollectorRunProcessorService {
  private readonly logger = new Logger(CollectorRunProcessorService.name);

  constructor(
    private readonly database: CollectorRunsDatabaseService,
    private readonly registry: CollectorRegistryService,
    private readonly jobs: JobProcessingService,
  ) {}

  async process(run: ClaimedCollectorRun): Promise<void> {
    const collector = this.registry.get(run.sourceType);
    if (!collector) {
      this.logger.warn(
        `No collector is implemented for ${run.sourceType}; marking run ${run.id} as FAILED.`,
      );
      await this.database.completeRun(
        run.id,
        'FAILED',
        {},
        `No collector is implemented for source type ${run.sourceType}.`,
      );
      return;
    }

    const controller = new AbortController();
    const source = toJobSourceConfig(run);
    const context = this.createCollectorContext(run, controller.signal);

    try {
      const validation = await collector.validateConfiguration(source);
      if (!validation.valid) {
        throw new CollectorError('INVALID_CONFIGURATION', validation.errors.join(' '), false);
      }

      const jobs = await collector.collect(source, context);
      const processing = await this.jobs.process(run.id, jobs);
      const status =
        processing.jobsSkipped > 0 || processing.analysisFailures > 0 ? 'PARTIAL' : 'COMPLETED';
      const summary = buildProcessingSummary(processing.jobsSkipped, processing.analysisFailures);
      await this.database.completeRun(
        run.id,
        status,
        processing,
        status === 'PARTIAL' ? summary : null,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Collector failed.';
      const code = error instanceof CollectorError ? error.code : 'SOURCE_UNAVAILABLE';
      this.logger.error(`Collector run ${run.id} failed with ${code}: ${message}`);
      await this.database.completeRun(run.id, 'FAILED', {}, message);
    }
  }

  private createCollectorContext(run: ClaimedCollectorRun, signal: AbortSignal): CollectorContext {
    return {
      collectorRunId: run.id,
      sourceId: run.sourceId,
      logger: this.logger,
      requestTimeoutMs: readPositiveNumber(run.configuration.requestTimeoutMs, 10_000),
      maxRetries: readNonNegativeNumber(run.configuration.maxRetries, 2),
      requestDelayMs: readNonNegativeNumber(run.configuration.requestDelayMs, 250),
      signal,
    };
  }
}

function buildProcessingSummary(jobsSkipped: number, analysisFailures: number): string {
  const parts: string[] = [];
  if (jobsSkipped > 0) parts.push(`${jobsSkipped} job(s) failed processing`);
  if (analysisFailures > 0) parts.push(`${analysisFailures} job(s) failed analysis`);
  return `${parts.join('; ')}.`;
}

function toJobSourceConfig(run: ClaimedCollectorRun): JobSourceConfig {
  return {
    id: run.sourceId,
    name: run.sourceName,
    type: run.sourceType,
    baseUrl: run.baseUrl,
    configuration: run.configuration,
  };
}

function readPositiveNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

function readNonNegativeNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}
