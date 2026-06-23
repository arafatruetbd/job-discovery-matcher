import { Injectable } from '@nestjs/common';
import type {
  AiRequirementExtractor,
  AnalysisJobInput,
  JobRequirementsAnalysis,
} from './analysis-types.js';

export const AI_REQUIREMENT_EXTRACTOR = Symbol('AI_REQUIREMENT_EXTRACTOR');

@Injectable()
export class DisabledAiRequirementExtractor implements AiRequirementExtractor {
  extract(_job: AnalysisJobInput, _deterministic: JobRequirementsAnalysis): Promise<unknown> {
    throw new Error('No AI requirement extractor is configured.');
  }
}
