import type {
  CandidateProfileResponse,
  EmploymentType,
  LanguageLevel,
  LanguageRequirement,
  Seniority,
  WorkAuthorization,
  WorkplaceType,
} from '../index';
import {
  COMPONENT_SCORE_BOUNDS,
  EMPLOYMENT_TYPE_SCORING,
  EXPERIENCE_SCORING,
  GERMAN_CRITICAL_PROFILE_MIN_LEVEL,
  GERMAN_CRITICAL_RECOMMENDATION_CAP,
  GERMAN_CRITICAL_REQUIREMENT_MIN_LEVEL,
  LANGUAGE_LEVEL_RANK,
  LANGUAGE_SCORING,
  LOCATION_SCORING,
  MATCH_COMPONENT_WEIGHTS,
  MATCH_RECOMMENDATION_THRESHOLDS,
  ROLE_SCORING,
  SCORING_VERSION,
  SKILL_SCORING,
  WORK_AUTHORIZATION_SCORING,
} from './scoring-config';

export type MatchRecommendation =
  | 'STRONG_MATCH'
  | 'GOOD_MATCH'
  | 'PARTIAL_MATCH'
  | 'LOW_MATCH'
  | 'NOT_ANALYZED';

export interface MatchingJobAnalysis {
  jobId: string;
  title: string;
  normalizedTitle: string;
  normalizedLocation: string | null;
  requiredSkills: string[];
  preferredSkills: string[];
  germanRequirement: LanguageRequirement;
  germanLevel: LanguageLevel | null;
  englishRequirement: LanguageRequirement;
  minimumYearsExperience: number | null;
  seniority: Seniority;
  employmentType: EmploymentType;
  workplaceType: WorkplaceType;
  evidence: unknown;
  analysisVersion: string;
}

export interface AppliedPenalty {
  code: string;
  label: string;
  details: Record<string, unknown>;
}

export interface MatchCalculationResult {
  jobId: string;
  profileId: string;
  overallScore: number;
  recommendation: MatchRecommendation;
  skillScore: number;
  languageScore: number;
  experienceScore: number;
  roleScore: number;
  employmentTypeScore: number;
  locationScore: number;
  workAuthorizationScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  strengths: string[];
  concerns: string[];
  appliedPenalties: AppliedPenalty[];
  scoringVersion: string;
  profileVersion: number;
  analysisVersion: string;
}

export function calculateMatch(
  profile: CandidateProfileResponse,
  analysis: MatchingJobAnalysis,
): MatchCalculationResult {
  const skills = scoreSkills(profile, analysis);
  const language = scoreLanguage(profile, analysis);
  const role = scoreRole(profile, analysis);
  const employmentType = scoreEmploymentType(profile, analysis);
  const experience = scoreExperience(profile, analysis);
  const location = scoreLocation(profile, analysis);
  const workAuthorization = scoreWorkAuthorization(profile.workAuthorization, analysis.evidence);

  const overallScore = clampScore(
    Math.round(
      skills.score * MATCH_COMPONENT_WEIGHTS.skills +
        language.score * MATCH_COMPONENT_WEIGHTS.language +
        role.score * MATCH_COMPONENT_WEIGHTS.role +
        employmentType.score * MATCH_COMPONENT_WEIGHTS.employmentType +
        experience.score * MATCH_COMPONENT_WEIGHTS.experience +
        location.score * MATCH_COMPONENT_WEIGHTS.location,
    ),
  );

  const baseRecommendation = recommendationForScore(overallScore);
  const recommendation = language.cap
    ? capRecommendation(baseRecommendation, language.cap)
    : baseRecommendation;

  return {
    jobId: analysis.jobId,
    profileId: profile.id,
    overallScore,
    recommendation,
    skillScore: skills.score,
    languageScore: language.score,
    experienceScore: experience.score,
    roleScore: role.score,
    employmentTypeScore: employmentType.score,
    locationScore: location.score,
    workAuthorizationScore: workAuthorization.score,
    matchedSkills: skills.matchedSkills,
    missingSkills: skills.missingSkills,
    strengths: [
      ...skills.strengths,
      ...language.strengths,
      ...role.strengths,
      ...employmentType.strengths,
      ...experience.strengths,
      ...location.strengths,
      ...workAuthorization.strengths,
    ],
    concerns: [
      ...skills.concerns,
      ...language.concerns,
      ...role.concerns,
      ...employmentType.concerns,
      ...experience.concerns,
      ...location.concerns,
      ...workAuthorization.concerns,
    ],
    appliedPenalties: [...language.penalties, ...workAuthorization.penalties],
    scoringVersion: SCORING_VERSION,
    profileVersion: profile.profileVersion,
    analysisVersion: analysis.analysisVersion,
  };
}

function scoreSkills(profile: CandidateProfileResponse, analysis: MatchingJobAnalysis) {
  const profileSkills = new Map(
    profile.skills.map((skill) => [normalizeSkillName(skill.displayName), skill.displayName]),
  );
  const required = uniqueNormalized(analysis.requiredSkills);
  const preferred = uniqueNormalized(analysis.preferredSkills);
  const matchedRequired = required.filter((skill) => profileSkills.has(skill));
  const matchedPreferred = preferred.filter((skill) => profileSkills.has(skill));
  const missingRequired = required.filter((skill) => !profileSkills.has(skill));
  const requiredScore =
    required.length === 0
      ? SKILL_SCORING.noRequiredSkillsScore
      : (matchedRequired.length / required.length) * COMPONENT_SCORE_BOUNDS.max;
  const preferredScore =
    preferred.length === 0
      ? SKILL_SCORING.noPreferredSkillsScore
      : (matchedPreferred.length / preferred.length) * COMPONENT_SCORE_BOUNDS.max;
  const matchedSkills = [...matchedRequired, ...matchedPreferred].map(displaySkill);
  const strengths =
    matchedSkills.length > 0
      ? [`Matched skills: ${matchedSkills.join(', ')}.`]
      : ['No required technical skills were extracted from the job.'];
  const concerns =
    missingRequired.length >= SKILL_SCORING.missingRequiredConcernThreshold
      ? [`Missing required skills: ${missingRequired.map(displaySkill).join(', ')}.`]
      : [];

  return {
    score: clampScore(
      Math.round(
        requiredScore * SKILL_SCORING.requiredWeight +
          preferredScore * SKILL_SCORING.preferredWeight,
      ),
    ),
    matchedSkills,
    missingSkills: missingRequired.map(displaySkill),
    strengths,
    concerns,
  };
}

function scoreLanguage(profile: CandidateProfileResponse, analysis: MatchingJobAnalysis) {
  const strengths: string[] = [];
  const concerns: string[] = [];
  const penalties: AppliedPenalty[] = [];
  let cap: MatchRecommendation | null = null;
  let germanScore: number = LANGUAGE_SCORING.notMentionedScore;

  if (analysis.germanRequirement !== 'NOT_MENTIONED') {
    const requiredLevel = analysis.germanLevel ?? GERMAN_CRITICAL_PROFILE_MIN_LEVEL;
    const satisfied = hasLanguageLevel(profile.germanLevel, requiredLevel);
    if (satisfied) {
      germanScore = LANGUAGE_SCORING.requiredSatisfiedScore;
      strengths.push(`German ${profile.germanLevel} satisfies the job requirement.`);
    } else if (analysis.germanRequirement === 'REQUIRED') {
      germanScore = LANGUAGE_SCORING.requiredBelowScore;
      concerns.push(
        `German requirement ${requiredLevel} is above the profile level ${profile.germanLevel}.`,
      );
      penalties.push({
        code: 'GERMAN_LEVEL_BELOW_REQUIRED',
        label: 'German requirement above profile level',
        details: { requiredLevel, profileLevel: profile.germanLevel },
      });
    } else if (analysis.germanRequirement === 'PREFERRED') {
      germanScore = LANGUAGE_SCORING.preferredBelowScore;
      concerns.push(`German ${requiredLevel} is preferred, profile has ${profile.germanLevel}.`);
    } else {
      germanScore = LANGUAGE_SCORING.optionalBelowScore;
    }

    if (
      isCriticalGermanIncompatibility(
        profile.germanLevel,
        requiredLevel,
        analysis.germanRequirement,
      )
    ) {
      cap = GERMAN_CRITICAL_RECOMMENDATION_CAP;
      concerns.push('Critical German-language incompatibility limits the recommendation.');
      penalties.push({
        code: 'GERMAN_CRITICAL_RECOMMENDATION_CAP',
        label: 'Recommendation capped by German requirement',
        details: {
          cap,
          requiredLevel,
          profileLevel: profile.germanLevel,
        },
      });
    }
  }

  let englishScore: number = LANGUAGE_SCORING.notMentionedScore;
  if (analysis.englishRequirement === 'REQUIRED') {
    englishScore = hasLanguageLevel(profile.englishLevel, 'B2')
      ? LANGUAGE_SCORING.requiredSatisfiedScore
      : LANGUAGE_SCORING.englishRequiredMissingScore;
    if (englishScore === LANGUAGE_SCORING.requiredSatisfiedScore) {
      strengths.push(`English ${profile.englishLevel} satisfies the job requirement.`);
    } else {
      concerns.push(`English is required, profile has ${profile.englishLevel}.`);
    }
  }

  return {
    score: clampScore(Math.min(germanScore, englishScore)),
    strengths,
    concerns,
    penalties,
    cap,
  };
}

function scoreRole(profile: CandidateProfileResponse, analysis: MatchingJobAnalysis) {
  if (analysis.seniority === 'UNKNOWN' && profile.targetRoles.length === 0) {
    return component(ROLE_SCORING.unknownScore);
  }

  const title = normalizeText(`${analysis.title} ${analysis.normalizedTitle}`);
  const exact = profile.targetRoles.some((role) => title === normalizeText(role));
  if (exact) {
    return component(ROLE_SCORING.exactMatchScore, ['Job title exactly matches a target role.']);
  }

  const contains = profile.targetRoles.some((role) => title.includes(normalizeText(role)));
  if (contains) {
    return component(ROLE_SCORING.titleContainsTargetScore, ['Job title matches a target role.']);
  }

  const related = profile.targetRoles.some((role) => {
    const normalizedRole = normalizeText(role);
    return (
      (title.includes('backend') && normalizedRole.includes('full')) ||
      (title.includes('full') && normalizedRole.includes('backend')) ||
      (title.includes('software') && normalizedRole.includes('backend'))
    );
  });
  if (related) {
    return component(ROLE_SCORING.relatedBackendFullStackScore, [
      'Job role is related to a target role.',
    ]);
  }

  return component(ROLE_SCORING.mismatchScore, [], ['Job role does not match target roles.']);
}

function scoreEmploymentType(profile: CandidateProfileResponse, analysis: MatchingJobAnalysis) {
  if (analysis.employmentType === 'UNKNOWN' || profile.preferredEmploymentTypes.length === 0) {
    return component(EMPLOYMENT_TYPE_SCORING.unknownScore);
  }
  if (profile.preferredEmploymentTypes.includes(analysis.employmentType)) {
    return component(EMPLOYMENT_TYPE_SCORING.exactMatchScore, [
      `Employment type ${analysis.employmentType} matches the profile preference.`,
    ]);
  }
  return component(
    EMPLOYMENT_TYPE_SCORING.mismatchScore,
    [],
    [`Employment type ${analysis.employmentType} is outside profile preferences.`],
  );
}

function scoreExperience(profile: CandidateProfileResponse, analysis: MatchingJobAnalysis) {
  if (analysis.minimumYearsExperience === null) {
    return component(EXPERIENCE_SCORING.noMinimumScore);
  }
  const gap = analysis.minimumYearsExperience - profile.totalYearsExperience;
  if (gap <= COMPONENT_SCORE_BOUNDS.min) {
    return component(EXPERIENCE_SCORING.meetsMinimumScore, [
      `Profile experience meets the ${analysis.minimumYearsExperience}-year requirement.`,
    ]);
  }
  if (gap <= EXPERIENCE_SCORING.oneYearGap) {
    return component(
      EXPERIENCE_SCORING.oneYearShortScore,
      [],
      ['Profile experience is slightly below the stated minimum.'],
    );
  }
  if (gap <= EXPERIENCE_SCORING.twoYearGap) {
    return component(
      EXPERIENCE_SCORING.twoYearsShortScore,
      [],
      ['Profile experience is below the stated minimum.'],
    );
  }
  return component(
    EXPERIENCE_SCORING.moreThanTwoYearsShortScore,
    [],
    ['Profile experience is materially below the stated minimum.'],
  );
}

function scoreLocation(profile: CandidateProfileResponse, analysis: MatchingJobAnalysis) {
  if (profile.preferredWorkplaceTypes.includes('REMOTE') && analysis.workplaceType === 'REMOTE') {
    return component(LOCATION_SCORING.remotePreferredScore, [
      'Remote workplace matches the profile.',
    ]);
  }
  if (!analysis.normalizedLocation && analysis.workplaceType === 'UNKNOWN') {
    return component(LOCATION_SCORING.unknownScore);
  }

  const location = normalizeText(analysis.normalizedLocation ?? '');
  const exact = profile.preferredLocations.some(
    (preferred) => location === normalizeText(preferred),
  );
  if (exact) {
    return component(LOCATION_SCORING.exactLocationScore, ['Job location matches the profile.']);
  }

  const country = profile.preferredLocations.some((preferred) => {
    const normalized = normalizeText(preferred);
    return normalized.length > 0 && location.includes(normalized);
  });
  if (country) {
    return component(LOCATION_SCORING.countryMatchScore, [
      'Job location is within a preferred area.',
    ]);
  }

  if (profile.preferredWorkplaceTypes.includes(analysis.workplaceType)) {
    return component(LOCATION_SCORING.workplacePreferredScore, [
      `Workplace type ${analysis.workplaceType} matches the profile.`,
    ]);
  }

  return component(
    LOCATION_SCORING.mismatchScore,
    [],
    ['Job location or workplace type is outside profile preferences.'],
  );
}

function scoreWorkAuthorization(workAuthorization: WorkAuthorization, evidence: unknown) {
  const text = JSON.stringify(evidence ?? {}).toLowerCase();
  if (!text.includes('sponsor') && !text.includes('visa')) {
    return component(WORK_AUTHORIZATION_SCORING.notSpecifiedScore);
  }
  if (workAuthorization === 'REQUIRES_SPONSORSHIP') {
    return component(
      WORK_AUTHORIZATION_SCORING.sponsorshipRequiredWithoutProfileScore,
      [],
      ['Job mentions sponsorship or visa requirements.'],
      [
        {
          code: 'WORK_AUTHORIZATION_REVIEW',
          label: 'Work authorization needs review',
          details: { workAuthorization },
        },
      ],
    );
  }
  return component(WORK_AUTHORIZATION_SCORING.compatibleScore, [
    'Work authorization appears compatible with the job evidence.',
  ]);
}

function component(
  score: number,
  strengths: string[] = [],
  concerns: string[] = [],
  penalties: AppliedPenalty[] = [],
) {
  return { score: clampScore(score), strengths, concerns, penalties };
}

function recommendationForScore(score: number): MatchRecommendation {
  if (score >= MATCH_RECOMMENDATION_THRESHOLDS.STRONG_MATCH) return 'STRONG_MATCH';
  if (score >= MATCH_RECOMMENDATION_THRESHOLDS.GOOD_MATCH) return 'GOOD_MATCH';
  if (score >= MATCH_RECOMMENDATION_THRESHOLDS.PARTIAL_MATCH) return 'PARTIAL_MATCH';
  return 'LOW_MATCH';
}

function capRecommendation(
  recommendation: MatchRecommendation,
  cap: MatchRecommendation,
): MatchRecommendation {
  const order: MatchRecommendation[] = ['LOW_MATCH', 'PARTIAL_MATCH', 'GOOD_MATCH', 'STRONG_MATCH'];
  return order.indexOf(recommendation) > order.indexOf(cap) ? cap : recommendation;
}

function isCriticalGermanIncompatibility(
  profileLevel: LanguageLevel,
  requiredLevel: LanguageLevel,
  requirement: LanguageRequirement,
): boolean {
  return (
    requirement === 'REQUIRED' &&
    LANGUAGE_LEVEL_RANK[requiredLevel] >=
      LANGUAGE_LEVEL_RANK[GERMAN_CRITICAL_REQUIREMENT_MIN_LEVEL] &&
    LANGUAGE_LEVEL_RANK[profileLevel] < LANGUAGE_LEVEL_RANK[GERMAN_CRITICAL_PROFILE_MIN_LEVEL]
  );
}

function hasLanguageLevel(profileLevel: LanguageLevel, requiredLevel: LanguageLevel): boolean {
  return LANGUAGE_LEVEL_RANK[profileLevel] >= LANGUAGE_LEVEL_RANK[requiredLevel];
}

function clampScore(value: number): number {
  return Math.max(
    COMPONENT_SCORE_BOUNDS.min,
    Math.min(COMPONENT_SCORE_BOUNDS.max, Math.round(value)),
  );
}

function uniqueNormalized(values: string[]): string[] {
  return Array.from(new Set(values.map(normalizeSkillName)))
    .filter(Boolean)
    .sort();
}

function normalizeSkillName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizeText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9+.#]+/g, ' ')
    .trim();
}

function displaySkill(value: string): string {
  return value
    .split(' ')
    .map((part) => {
      const lower = part.toLowerCase();
      if (lower === 'node.js') return 'Node.js';
      if (lower === 'typescript') return 'TypeScript';
      if (lower === 'javascript') return 'JavaScript';
      if (lower === 'nestjs') return 'NestJS';
      if (lower === 'postgresql') return 'PostgreSQL';
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join(' ');
}
