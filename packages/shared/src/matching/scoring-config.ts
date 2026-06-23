import type { LanguageLevel } from '../index';

export const SCORING_VERSION = 'scoring-v1';

export const MATCH_RECOMMENDATION_THRESHOLDS = {
  STRONG_MATCH: 85,
  GOOD_MATCH: 70,
  PARTIAL_MATCH: 50,
  LOW_MATCH: 0,
} as const;

export const MATCH_COMPONENT_WEIGHTS = {
  skills: 0.35,
  language: 0.25,
  role: 0.15,
  employmentType: 0.1,
  experience: 0.1,
  location: 0.05,
} as const;

export const GERMAN_CRITICAL_REQUIREMENT_MIN_LEVEL: LanguageLevel = 'C1';
export const GERMAN_CRITICAL_PROFILE_MIN_LEVEL: LanguageLevel = 'B2';
export const GERMAN_CRITICAL_RECOMMENDATION_CAP = 'PARTIAL_MATCH';

export const LANGUAGE_LEVEL_RANK: Record<LanguageLevel, number> = {
  NONE: 0,
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 4,
  C1: 5,
  C2: 6,
  NATIVE: 7,
  UNKNOWN: 0,
};

export const COMPONENT_SCORE_BOUNDS = {
  min: 0,
  max: 100,
} as const;

export const SKILL_SCORING = {
  requiredWeight: 0.8,
  preferredWeight: 0.2,
  noRequiredSkillsScore: 100,
  noPreferredSkillsScore: 100,
  missingRequiredConcernThreshold: 1,
} as const;

export const LANGUAGE_SCORING = {
  notMentionedScore: 100,
  optionalSatisfiedScore: 100,
  optionalBelowScore: 80,
  preferredSatisfiedScore: 100,
  preferredBelowScore: 60,
  requiredSatisfiedScore: 100,
  requiredBelowScore: 20,
  englishRequiredMissingScore: 35,
} as const;

export const ROLE_SCORING = {
  unknownScore: 80,
  exactMatchScore: 100,
  titleContainsTargetScore: 90,
  relatedBackendFullStackScore: 75,
  mismatchScore: 45,
} as const;

export const EMPLOYMENT_TYPE_SCORING = {
  unknownScore: 80,
  exactMatchScore: 100,
  mismatchScore: 40,
} as const;

export const EXPERIENCE_SCORING = {
  noMinimumScore: 100,
  meetsMinimumScore: 100,
  oneYearShortScore: 70,
  twoYearsShortScore: 45,
  moreThanTwoYearsShortScore: 20,
  oneYearGap: 1,
  twoYearGap: 2,
} as const;

export const LOCATION_SCORING = {
  unknownScore: 80,
  remotePreferredScore: 100,
  exactLocationScore: 100,
  countryMatchScore: 85,
  workplacePreferredScore: 80,
  mismatchScore: 45,
} as const;

export const WORK_AUTHORIZATION_SCORING = {
  notSpecifiedScore: 100,
  compatibleScore: 100,
  sponsorshipRequiredWithoutProfileScore: 55,
  sponsorshipConcernScore: 75,
} as const;
