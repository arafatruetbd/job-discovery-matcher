import type {
  EmploymentType,
  LanguageLevel,
  LanguageRequirement,
  Seniority,
  WorkplaceType,
} from '@job-matcher/shared';
import {
  ANALYSIS_SCHEMA_VERSION,
  type JobRequirementsAnalysis,
  type RequirementEvidence,
} from './analysis-types.js';

const LANGUAGE_REQUIREMENTS = ['NOT_MENTIONED', 'OPTIONAL', 'PREFERRED', 'REQUIRED'] as const;
const LANGUAGE_LEVELS = ['NONE', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'NATIVE', 'UNKNOWN'] as const;
const SENIORITIES = [
  'WORKING_STUDENT',
  'INTERN',
  'JUNIOR',
  'MID',
  'SENIOR',
  'LEAD',
  'MANAGER',
  'UNKNOWN',
] as const;
const EMPLOYMENT_TYPES = [
  'FULL_TIME',
  'PART_TIME',
  'WORKING_STUDENT',
  'INTERNSHIP',
  'CONTRACT',
  'TEMPORARY',
  'UNKNOWN',
] as const;
const WORKPLACE_TYPES = ['REMOTE', 'HYBRID', 'ONSITE', 'UNKNOWN'] as const;

export class InvalidAiAnalysisError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidAiAnalysisError';
  }
}

export function validateAiAnalysis(
  value: unknown,
  fallback: JobRequirementsAnalysis,
): JobRequirementsAnalysis {
  const parsed = parseJsonObject(value);
  const requiredSkills = readStringArray(parsed, 'requiredSkills');
  const preferredSkills = readStringArray(parsed, 'preferredSkills');
  const germanRequirement = readEnum(
    parsed,
    'germanRequirement',
    LANGUAGE_REQUIREMENTS,
  ) as LanguageRequirement;
  const germanLevel = readNullableEnum(
    parsed,
    'germanLevel',
    LANGUAGE_LEVELS,
  ) as LanguageLevel | null;
  const englishRequirement = readEnum(
    parsed,
    'englishRequirement',
    LANGUAGE_REQUIREMENTS,
  ) as LanguageRequirement;
  const minimumYearsExperience = readNullableNumber(parsed, 'minimumYearsExperience');
  const seniority = readEnum(parsed, 'seniority', SENIORITIES) as Seniority;
  const employmentType = readEnum(parsed, 'employmentType', EMPLOYMENT_TYPES) as EmploymentType;
  const workplaceType = readEnum(parsed, 'workplaceType', WORKPLACE_TYPES) as WorkplaceType;
  const educationRequirements = readStringArray(parsed, 'educationRequirements');
  const evidence = readEvidenceArray(parsed);
  const confidence = readConfidence(parsed);

  return {
    requiredSkills,
    preferredSkills,
    germanRequirement,
    germanLevel,
    englishRequirement,
    minimumYearsExperience,
    seniority,
    employmentType,
    workplaceType,
    educationRequirements,
    evidence: evidence.length > 0 ? evidence : fallback.evidence,
    confidence,
    analysisSchemaVersion: ANALYSIS_SCHEMA_VERSION,
    promptVersion: fallback.promptVersion,
    modelName: fallback.modelName,
  };
}

function parseJsonObject(value: unknown): Record<string, unknown> {
  const parsed = typeof value === 'string' ? safeParse(value) : value;
  if (!isRecord(parsed)) {
    throw new InvalidAiAnalysisError('AI output must be a JSON object.');
  }
  return parsed;
}

function safeParse(value: string): unknown {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    throw new InvalidAiAnalysisError('AI output was not valid JSON.');
  }
}

function readStringArray(source: Record<string, unknown>, key: string): string[] {
  const value = source[key];
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    throw new InvalidAiAnalysisError(`${key} must be an array of strings.`);
  }
  const items = value as string[];
  return [...new Set(items.map((item) => item.trim()).filter(Boolean))];
}

function readEnum(
  source: Record<string, unknown>,
  key: string,
  allowed: readonly string[],
): string {
  const value = source[key];
  if (typeof value !== 'string' || !allowed.includes(value)) {
    throw new InvalidAiAnalysisError(`${key} has an invalid value.`);
  }
  return value;
}

function readNullableEnum(
  source: Record<string, unknown>,
  key: string,
  allowed: readonly string[],
): string | null {
  const value = source[key];
  if (value === null) return null;
  if (typeof value !== 'string' || !allowed.includes(value)) {
    throw new InvalidAiAnalysisError(`${key} has an invalid value.`);
  }
  return value;
}

function readNullableNumber(source: Record<string, unknown>, key: string): number | null {
  const value = source[key];
  if (value === null) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new InvalidAiAnalysisError(`${key} must be a non-negative number or null.`);
  }
  return value;
}

function readConfidence(source: Record<string, unknown>): number {
  const value = source.confidence;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new InvalidAiAnalysisError('confidence must be between 0 and 1.');
  }
  return value;
}

function readEvidenceArray(source: Record<string, unknown>): RequirementEvidence[] {
  const value = source.evidence;
  if (!Array.isArray(value)) {
    throw new InvalidAiAnalysisError('evidence must be an array.');
  }
  return value.map((item) => {
    if (
      !isRecord(item) ||
      typeof item.field !== 'string' ||
      typeof item.value !== 'string' ||
      typeof item.snippet !== 'string'
    ) {
      throw new InvalidAiAnalysisError(
        'evidence entries must contain field, value, and snippet strings.',
      );
    }
    return {
      field: item.field,
      value: item.value,
      snippet: item.snippet,
    };
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
