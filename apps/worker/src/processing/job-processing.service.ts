import {
  JobPersistenceDatabaseService,
  type PersistNormalizedJobResult,
} from '@job-matcher/database';
import type { CollectorRunStatisticsResponse, RawJob } from '@job-matcher/shared';
import { Injectable } from '@nestjs/common';
import { RequirementAnalysisService } from '../analysis/requirement-analysis.service.js';
import { MatchingService } from '../matching/matching.service.js';
import { JobNormalizationError, normalizeRawJob } from '../normalization/job-normalizer.js';

export interface JobProcessingResult extends CollectorRunStatisticsResponse {
  errors: Array<{
    stage: 'NORMALIZATION' | 'PERSISTENCE' | 'ANALYSIS';
    errorCode: string;
    message: string;
    externalJobId: string | null;
    sourceUrl: string | null;
  }>;
}

@Injectable()
export class JobProcessingService {
  constructor(
    private readonly database: JobPersistenceDatabaseService,
    private readonly analysis: RequirementAnalysisService,
    private readonly matching: MatchingService,
  ) {}

  async process(runId: string, rawJobs: RawJob[]): Promise<JobProcessingResult> {
    const result: JobProcessingResult = {
      jobsDiscovered: rawJobs.length,
      jobsCreated: 0,
      jobsUpdated: 0,
      duplicatesDetected: 0,
      jobsSkipped: 0,
      analysisFailures: 0,
      errors: [],
    };

    for (const rawJob of rawJobs) {
      try {
        const persisted = await this.database.upsertCollectedJob(normalizeRawJob(rawJob));
        applyPersistenceResult(result, persisted);
        const analysisOutcome = persisted.contentChanged
          ? await this.analysis.analyzeChangedJob(persisted.jobId)
          : await this.analysis.markNotRequired(persisted.jobId);
        if (analysisOutcome === 'FAILED') {
          result.analysisFailures += 1;
          result.errors.push({
            stage: 'ANALYSIS',
            errorCode: 'ANALYSIS_FAILED',
            message: 'Requirement analysis failed for the normalized job.',
            externalJobId: rawJob.externalJobId,
            sourceUrl: rawJob.originalUrl,
          });
          await this.database.recordProcessingError({
            collectorRunId: runId,
            stage: 'ANALYSIS',
            errorCode: 'ANALYSIS_FAILED',
            message: 'Requirement analysis failed for the normalized job.',
            externalJobId: rawJob.externalJobId,
            sourceUrl: rawJob.originalUrl,
            retryable: true,
            details: { jobId: persisted.jobId },
          });
        } else if (analysisOutcome === 'COMPLETED' || analysisOutcome === 'NOT_REQUIRED') {
          await this.matching.calculateForJob(persisted.jobId);
        }
      } catch (error) {
        result.jobsSkipped += 1;
        const isNormalization = error instanceof JobNormalizationError;
        result.errors.push({
          stage: isNormalization ? 'NORMALIZATION' : 'PERSISTENCE',
          errorCode: isNormalization ? 'INVALID_RAW_JOB' : 'JOB_PERSISTENCE_FAILED',
          message: error instanceof Error ? error.message : 'Job processing failed.',
          externalJobId: rawJob.externalJobId,
          sourceUrl: rawJob.originalUrl,
        });
        await this.database.recordProcessingError({
          collectorRunId: runId,
          stage: isNormalization ? 'NORMALIZATION' : 'PERSISTENCE',
          errorCode: isNormalization ? 'INVALID_RAW_JOB' : 'JOB_PERSISTENCE_FAILED',
          message: error instanceof Error ? error.message : 'Job processing failed.',
          externalJobId: rawJob.externalJobId,
          sourceUrl: rawJob.originalUrl,
          retryable: false,
          details: {},
        });
      }
    }

    return result;
  }
}

function applyPersistenceResult(
  aggregate: JobProcessingResult,
  persisted: PersistNormalizedJobResult,
): void {
  if (persisted.created) {
    aggregate.jobsCreated += 1;
  } else {
    aggregate.jobsUpdated += 1;
  }
  if (persisted.duplicate) {
    aggregate.duplicatesDetected += 1;
  }
}
