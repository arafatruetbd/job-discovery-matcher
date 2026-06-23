import type {
  EmploymentType,
  LanguageLevel,
  LanguageRequirement,
  Seniority,
  WorkplaceType,
} from '@job-matcher/shared';

export const ANALYSIS_SCHEMA_VERSION = 'analysis-v1';
export const ANALYSIS_PROMPT_VERSION = 'requirements-v1';

export interface AnalysisJobInput {
  jobId: string;
  title: string;
  descriptionText: string;
  employmentType: EmploymentType;
  workplaceType: WorkplaceType;
}

export interface RequirementEvidence {
  field: string;
  value: string;
  snippet: string;
}

export interface JobRequirementsAnalysis {
  requiredSkills: string[];
  preferredSkills: string[];
  germanRequirement: LanguageRequirement;
  germanLevel: LanguageLevel | null;
  englishRequirement: LanguageRequirement;
  minimumYearsExperience: number | null;
  seniority: Seniority;
  employmentType: EmploymentType;
  workplaceType: WorkplaceType;
  educationRequirements: string[];
  evidence: RequirementEvidence[];
  confidence: number;
  analysisSchemaVersion: string;
  promptVersion: string | null;
  modelName: string | null;
}

export interface StoredAnalysisResult extends JobRequirementsAnalysis {
  processingDurationMs: number;
}

export interface AnalysisFailure {
  errorCode: string;
  errorMessage: string;
  processingDurationMs: number;
  analysisSchemaVersion: string;
  promptVersion: string | null;
  modelName: string | null;
}

export interface AiRequirementExtractor {
  extract(job: AnalysisJobInput, deterministic: JobRequirementsAnalysis): Promise<unknown>;
}
