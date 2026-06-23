import { loadAiConfig, loadWorkerConfig } from '@job-matcher/config';
import { CollectorRunsDatabaseService, JobPersistenceDatabaseService } from '@job-matcher/database';
import { Module } from '@nestjs/common';
import { AI_CONFIG, RequirementAnalysisService } from './analysis/requirement-analysis.service.js';
import {
  AI_REQUIREMENT_EXTRACTOR,
  DisabledAiRequirementExtractor,
} from './analysis/ai-requirement.extractor.js';
import { DeterministicRequirementsExtractor } from './analysis/deterministic-requirements.extractor.js';
import { CollectorRegistryService } from './collectors/collector-registry.service.js';
import {
  GreenhouseCollector,
  greenhouseHttpClientProvider,
} from './collectors/greenhouse/greenhouse.collector.js';
import { LeverCollector, leverHttpClientProvider } from './collectors/lever/lever.collector.js';
import { MatchingService } from './matching/matching.service.js';
import { CollectorRunProcessorService } from './processing/collector-run-processor.service.js';
import { JobProcessingService } from './processing/job-processing.service.js';
import { RunClaimerService } from './processing/run-claimer.service.js';
import { CollectorRunPollerService } from './scheduler/collector-run-poller.service.js';
import { AbandonedRunRecoveryService } from './scheduler/abandoned-run-recovery.service.js';
import { SourceSchedulerService } from './scheduler/source-scheduler.service.js';
import { WORKER_CONFIG } from './worker-config.js';

@Module({
  providers: [
    CollectorRunsDatabaseService,
    JobPersistenceDatabaseService,
    DeterministicRequirementsExtractor,
    RequirementAnalysisService,
    DisabledAiRequirementExtractor,
    {
      provide: AI_REQUIREMENT_EXTRACTOR,
      useExisting: DisabledAiRequirementExtractor,
    },
    {
      provide: AI_CONFIG,
      useFactory: () => loadAiConfig(),
    },
    {
      provide: WORKER_CONFIG,
      useFactory: () => loadWorkerConfig(),
    },
    greenhouseHttpClientProvider,
    GreenhouseCollector,
    leverHttpClientProvider,
    LeverCollector,
    CollectorRegistryService,
    MatchingService,
    RunClaimerService,
    JobProcessingService,
    CollectorRunProcessorService,
    CollectorRunPollerService,
    SourceSchedulerService,
    AbandonedRunRecoveryService,
  ],
})
export class WorkerModule {}
