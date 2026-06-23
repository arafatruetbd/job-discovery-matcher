import type { AiConfig } from '@job-matcher/config';
import type { JobPersistenceDatabaseService } from '@job-matcher/database';
import type { AiRequirementExtractor } from './analysis-types.js';
import { DeterministicRequirementsExtractor } from './deterministic-requirements.extractor.js';
import { RequirementAnalysisService } from './requirement-analysis.service.js';

const baseConfig: AiConfig = {
  AI_ENABLED: false,
  AI_PROVIDER: '',
  AI_API_KEY: '',
  AI_MODEL: '',
  AI_BASE_URL: '',
  AI_TIMEOUT_MS: 45_000,
  AI_MAX_RETRIES: 2,
  AI_TEMPERATURE: 0,
  AI_MAX_OUTPUT_TOKENS: 1500,
  AI_PROMPT_VERSION: '1.0',
  AI_ANALYSIS_SCHEMA_VERSION: '1.0',
};

function databaseMock() {
  return {
    markAnalysisProcessing: jest.fn().mockResolvedValue(true),
    getJobForAnalysis: jest.fn().mockResolvedValue({
      jobId: 'job-1',
      title: 'Backend Engineer',
      descriptionText: 'German C1 required. TypeScript and PostgreSQL required.',
      employmentType: 'FULL_TIME',
      workplaceType: 'HYBRID',
    }),
    completeJobAnalysis: jest.fn().mockResolvedValue(undefined),
    failJobAnalysis: jest.fn().mockResolvedValue(undefined),
    markAnalysisNotRequired: jest.fn().mockResolvedValue(undefined),
  } as unknown as jest.Mocked<JobPersistenceDatabaseService>;
}

describe('RequirementAnalysisService', () => {
  it('does not call AI when AI_ENABLED=false', async () => {
    const database = databaseMock();
    const ai: jest.Mocked<AiRequirementExtractor> = {
      extract: jest.fn(),
    };

    const outcome = await new RequirementAnalysisService(
      database,
      new DeterministicRequirementsExtractor(),
      ai,
      baseConfig,
    ).analyzeChangedJob('job-1');

    expect(outcome).toBe('COMPLETED');
    expect(ai.extract).not.toHaveBeenCalled();
    expect(database.completeJobAnalysis).toHaveBeenCalledWith(
      expect.objectContaining({
        jobId: 'job-1',
        germanRequirement: 'REQUIRED',
        germanLevel: 'C1',
      }),
    );
  });

  it('calls AI only when AI_ENABLED=true', async () => {
    const database = databaseMock();
    const ai: jest.Mocked<AiRequirementExtractor> = {
      extract: jest.fn().mockResolvedValue({
        requiredSkills: ['TypeScript'],
        preferredSkills: ['React'],
        germanRequirement: 'REQUIRED',
        germanLevel: 'C1',
        englishRequirement: 'NOT_MENTIONED',
        minimumYearsExperience: null,
        seniority: 'UNKNOWN',
        employmentType: 'FULL_TIME',
        workplaceType: 'HYBRID',
        educationRequirements: [],
        evidence: [],
        confidence: 0.9,
      }),
    };

    const outcome = await new RequirementAnalysisService(
      database,
      new DeterministicRequirementsExtractor(),
      ai,
      {
        ...baseConfig,
        AI_ENABLED: true,
        AI_PROVIDER: 'mock',
        AI_API_KEY: 'test-key',
        AI_MODEL: 'mock-model',
      },
    ).analyzeChangedJob('job-1');

    expect(outcome).toBe('COMPLETED');
    expect(ai.extract).toHaveBeenCalledTimes(1);
    expect(database.completeJobAnalysis).toHaveBeenCalledWith(
      expect.objectContaining({
        modelName: 'mock-model',
        preferredSkills: ['React'],
      }),
    );
  });

  it('marks invalid AI JSON as FAILED instead of COMPLETED', async () => {
    const database = databaseMock();
    const ai: jest.Mocked<AiRequirementExtractor> = {
      extract: jest.fn().mockResolvedValue('{"requiredSkills":["TypeScript"]'),
    };

    const outcome = await new RequirementAnalysisService(
      database,
      new DeterministicRequirementsExtractor(),
      ai,
      {
        ...baseConfig,
        AI_ENABLED: true,
        AI_PROVIDER: 'mock',
        AI_API_KEY: 'test-key',
        AI_MODEL: 'mock-model',
      },
    ).analyzeChangedJob('job-1');

    expect(outcome).toBe('FAILED');
    expect(database.completeJobAnalysis).not.toHaveBeenCalled();
    expect(database.failJobAnalysis).toHaveBeenCalledWith(
      expect.objectContaining({
        jobId: 'job-1',
        errorCode: 'INVALID_AI_OUTPUT',
      }),
    );
  });

  it('marks analysis NOT_REQUIRED for unchanged content', async () => {
    const database = databaseMock();

    const outcome = await new RequirementAnalysisService(
      database,
      new DeterministicRequirementsExtractor(),
      undefined,
      baseConfig,
    ).markNotRequired('job-1');

    expect(outcome).toBe('NOT_REQUIRED');
    expect(database.markAnalysisNotRequired).toHaveBeenCalledWith('job-1');
  });
});
