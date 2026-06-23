import { loadAiConfig, type AiConfig } from '@job-matcher/config';
import { JobPersistenceDatabaseService } from '@job-matcher/database';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { InvalidAiAnalysisError, validateAiAnalysis } from './ai-analysis.schema.js';
import { AI_REQUIREMENT_EXTRACTOR } from './ai-requirement.extractor.js';
import {
  ANALYSIS_PROMPT_VERSION,
  ANALYSIS_SCHEMA_VERSION,
  type AiRequirementExtractor,
  type JobRequirementsAnalysis,
} from './analysis-types.js';
import { DeterministicRequirementsExtractor } from './deterministic-requirements.extractor.js';

export type RequirementAnalysisOutcome = 'COMPLETED' | 'FAILED' | 'NOT_REQUIRED' | 'SKIPPED';
export const AI_CONFIG = Symbol('AI_CONFIG');

@Injectable()
export class RequirementAnalysisService {
  private readonly logger = new Logger(RequirementAnalysisService.name);
  private readonly aiConfig: AiConfig;

  constructor(
    private readonly database: JobPersistenceDatabaseService,
    private readonly deterministic: DeterministicRequirementsExtractor,
    @Optional()
    @Inject(AI_REQUIREMENT_EXTRACTOR)
    private readonly aiExtractor?: AiRequirementExtractor,
    @Optional() @Inject(AI_CONFIG) aiConfig?: AiConfig,
  ) {
    this.aiConfig = aiConfig ?? loadAiConfig();
  }

  async analyzeChangedJob(jobId: string): Promise<RequirementAnalysisOutcome> {
    const startedAt = Date.now();
    const claimed = await this.database.markAnalysisProcessing(jobId);
    if (!claimed) {
      return 'SKIPPED';
    }

    const job = await this.database.getJobForAnalysis(jobId);
    if (!job) {
      await this.database.failJobAnalysis(
        this.failure(jobId, startedAt, 'JOB_NOT_FOUND', 'Job was not found for analysis.'),
      );
      return 'FAILED';
    }

    try {
      const deterministic = this.deterministic.extract(job);
      const result = this.aiConfig.AI_ENABLED
        ? await this.extractWithAi(job, deterministic)
        : deterministic;

      await this.database.completeJobAnalysis({
        ...result,
        jobId,
        analysisSchemaVersion: this.aiConfig.AI_ANALYSIS_SCHEMA_VERSION || ANALYSIS_SCHEMA_VERSION,
        processingDurationMs: Date.now() - startedAt,
      });
      return 'COMPLETED';
    } catch (error) {
      const errorCode =
        error instanceof InvalidAiAnalysisError ? 'INVALID_AI_OUTPUT' : 'ANALYSIS_FAILED';
      const message = error instanceof Error ? error.message : 'Requirement analysis failed.';
      this.logger.warn(
        `Requirement analysis for job ${jobId} failed with ${errorCode}: ${message}`,
      );
      await this.database.failJobAnalysis(this.failure(jobId, startedAt, errorCode, message));
      return 'FAILED';
    }
  }

  async markNotRequired(jobId: string): Promise<RequirementAnalysisOutcome> {
    await this.database.markAnalysisNotRequired(jobId);
    return 'NOT_REQUIRED';
  }

  private async extractWithAi(
    job: Parameters<DeterministicRequirementsExtractor['extract']>[0],
    deterministic: JobRequirementsAnalysis,
  ): Promise<JobRequirementsAnalysis> {
    if (!this.aiExtractor) {
      throw new Error('AI_ENABLED=true but no AI requirement extractor is configured.');
    }
    const aiOutput = await this.aiExtractor.extract(job, deterministic);
    return {
      ...validateAiAnalysis(aiOutput, deterministic),
      promptVersion: this.aiConfig.AI_PROMPT_VERSION || ANALYSIS_PROMPT_VERSION,
      modelName: this.aiConfig.AI_MODEL || null,
    };
  }

  private failure(jobId: string, startedAt: number, errorCode: string, errorMessage: string) {
    return {
      jobId,
      errorCode,
      errorMessage: sanitizeError(errorMessage),
      processingDurationMs: Date.now() - startedAt,
      analysisSchemaVersion: this.aiConfig.AI_ANALYSIS_SCHEMA_VERSION || ANALYSIS_SCHEMA_VERSION,
      promptVersion: this.aiConfig.AI_ENABLED
        ? this.aiConfig.AI_PROMPT_VERSION || ANALYSIS_PROMPT_VERSION
        : null,
      modelName: this.aiConfig.AI_ENABLED ? this.aiConfig.AI_MODEL || null : null,
    };
  }
}

function sanitizeError(message: string): string {
  return message.replace(/\s+/g, ' ').slice(0, 500);
}
