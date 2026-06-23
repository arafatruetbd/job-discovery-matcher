import type { CandidateProfileResponse, MatchingJobAnalysis } from '../index';
import { SCORING_VERSION } from './scoring-config';
import { calculateMatch } from './scoring';

const profile: CandidateProfileResponse = {
  id: '00000000-0000-0000-0000-000000000001',
  profileVersion: 3,
  displayName: 'Arafat Hossain',
  currentLocation: 'Siegen, Germany',
  totalYearsExperience: 5,
  germanLevel: 'A1',
  englishLevel: 'C1',
  workAuthorization: 'STUDENT_RESIDENCE',
  targetRoles: ['Backend Engineer', 'Full-Stack Engineer'],
  preferredEmploymentTypes: ['FULL_TIME', 'WORKING_STUDENT'],
  preferredLocations: ['Germany', 'Berlin'],
  preferredWorkplaceTypes: ['REMOTE', 'HYBRID'],
  minimumMatchScore: 60,
  germanFilterPreference: 'SHOW_WITH_WARNING',
  skills: [
    {
      id: 'skill-1',
      displayName: 'TypeScript',
      normalizedName: 'typescript',
      level: 'ADVANCED',
      yearsExperience: 4,
      priority: 5,
    },
    {
      id: 'skill-2',
      displayName: 'Node.js',
      normalizedName: 'node.js',
      level: 'ADVANCED',
      yearsExperience: 4,
      priority: 5,
    },
  ],
  createdAt: '2026-06-21T10:00:00.000Z',
  updatedAt: '2026-06-21T10:00:00.000Z',
};

const analysis: MatchingJobAnalysis = {
  jobId: 'job-1',
  title: 'Backend Engineer',
  normalizedTitle: 'backend engineer',
  normalizedLocation: 'berlin germany',
  requiredSkills: ['TypeScript', 'Node.js'],
  preferredSkills: ['PostgreSQL'],
  germanRequirement: 'NOT_MENTIONED',
  germanLevel: null,
  englishRequirement: 'REQUIRED',
  minimumYearsExperience: 3,
  seniority: 'MID',
  employmentType: 'FULL_TIME',
  workplaceType: 'HYBRID',
  evidence: [{ field: 'englishRequirement', value: 'REQUIRED', snippet: 'English required' }],
  analysisVersion: 'analysis-v1',
};

describe('calculateMatch', () => {
  it('is deterministic for identical inputs', () => {
    const first = calculateMatch(profile, analysis);
    const second = calculateMatch(profile, analysis);

    expect(second).toEqual(first);
  });

  it('keeps every component and overall score between 0 and 100', () => {
    const result = calculateMatch(profile, {
      ...analysis,
      requiredSkills: ['Rust', 'Go', 'Java'],
      minimumYearsExperience: 10,
      employmentType: 'CONTRACT',
      workplaceType: 'ONSITE',
    });

    const scores = [
      result.overallScore,
      result.skillScore,
      result.languageScore,
      result.experienceScore,
      result.roleScore,
      result.employmentTypeScore,
      result.locationScore,
      result.workAuthorizationScore,
    ];
    expect(scores.every((score) => Number.isInteger(score) && score >= 0 && score <= 100)).toBe(
      true,
    );
  });

  it('stores scoring, profile, and analysis versions in the result', () => {
    const result = calculateMatch(profile, analysis);

    expect(result.scoringVersion).toBe(SCORING_VERSION);
    expect(result.profileVersion).toBe(3);
    expect(result.analysisVersion).toBe('analysis-v1');
  });

  it('caps German C1 required against profile A1 and creates visible concerns', () => {
    const result = calculateMatch(profile, {
      ...analysis,
      germanRequirement: 'REQUIRED',
      germanLevel: 'C1',
      englishRequirement: 'NOT_MENTIONED',
      requiredSkills: ['TypeScript', 'Node.js'],
      preferredSkills: [],
    });

    expect(['LOW_MATCH', 'PARTIAL_MATCH']).toContain(result.recommendation);
    expect(result.languageScore).toBeLessThan(50);
    expect(result.concerns.join(' ')).toMatch(/German/);
    expect(result.appliedPenalties.map((penalty) => penalty.code)).toContain(
      'GERMAN_CRITICAL_RECOMMENDATION_CAP',
    );
  });

  it('does not apply a German penalty for an English-only job', () => {
    const result = calculateMatch(profile, {
      ...analysis,
      germanRequirement: 'NOT_MENTIONED',
      germanLevel: null,
      englishRequirement: 'REQUIRED',
    });

    expect(result.languageScore).toBe(100);
    expect(result.concerns.join(' ')).not.toMatch(/German/);
    expect(result.appliedPenalties.map((penalty) => penalty.code)).not.toContain(
      'GERMAN_CRITICAL_RECOMMENDATION_CAP',
    );
  });
});
