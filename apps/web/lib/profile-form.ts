import type {
  ApiErrorDetail,
  CandidateProfileResponse,
  UpsertProfileRequest,
} from '@job-matcher/shared';

export type ProfileFormValues = {
  displayName: string;
  currentLocation: string;
  totalYearsExperience: number;
  germanLevel: string;
  englishLevel: string;
  workAuthorization: string;
  targetRolesText: string;
  preferredEmploymentTypes: string[];
  preferredLocationsText: string;
  preferredWorkplaceTypes: string[];
  minimumMatchScore: number;
  germanFilterPreference: string;
  skills: {
    displayName: string;
    level: string;
    yearsExperience: number | null;
    priority: number;
  }[];
};

export const emptyProfileFormValues: ProfileFormValues = {
  displayName: '',
  currentLocation: '',
  totalYearsExperience: 0,
  germanLevel: 'A1',
  englishLevel: 'C1',
  workAuthorization: 'NOT_SPECIFIED',
  targetRolesText: '',
  preferredEmploymentTypes: ['WORKING_STUDENT'],
  preferredLocationsText: '',
  preferredWorkplaceTypes: ['REMOTE'],
  minimumMatchScore: 60,
  germanFilterPreference: 'SHOW_WITH_WARNING',
  skills: [{ displayName: '', level: 'INTERMEDIATE', yearsExperience: null, priority: 3 }],
};

export function profileToFormValues(profile: CandidateProfileResponse): ProfileFormValues {
  return {
    displayName: profile.displayName ?? '',
    currentLocation: profile.currentLocation ?? '',
    totalYearsExperience: profile.totalYearsExperience,
    germanLevel: profile.germanLevel,
    englishLevel: profile.englishLevel,
    workAuthorization: profile.workAuthorization,
    targetRolesText: profile.targetRoles.join('\n'),
    preferredEmploymentTypes: profile.preferredEmploymentTypes,
    preferredLocationsText: profile.preferredLocations.join('\n'),
    preferredWorkplaceTypes: profile.preferredWorkplaceTypes,
    minimumMatchScore: profile.minimumMatchScore,
    germanFilterPreference: profile.germanFilterPreference,
    skills: profile.skills.map((skill) => ({
      displayName: skill.displayName,
      level: skill.level,
      yearsExperience: skill.yearsExperience,
      priority: skill.priority,
    })),
  };
}

export function buildProfileRequest(values: ProfileFormValues): UpsertProfileRequest {
  return {
    displayName: nullableText(values.displayName),
    currentLocation: nullableText(values.currentLocation),
    totalYearsExperience: Number(values.totalYearsExperience),
    germanLevel: values.germanLevel as UpsertProfileRequest['germanLevel'],
    englishLevel: values.englishLevel as UpsertProfileRequest['englishLevel'],
    workAuthorization: values.workAuthorization as UpsertProfileRequest['workAuthorization'],
    targetRoles: lines(values.targetRolesText),
    preferredEmploymentTypes:
      values.preferredEmploymentTypes as UpsertProfileRequest['preferredEmploymentTypes'],
    preferredLocations: lines(values.preferredLocationsText),
    preferredWorkplaceTypes:
      values.preferredWorkplaceTypes as UpsertProfileRequest['preferredWorkplaceTypes'],
    minimumMatchScore: Number(values.minimumMatchScore),
    germanFilterPreference:
      values.germanFilterPreference as UpsertProfileRequest['germanFilterPreference'],
    skills: values.skills.map((skill) => ({
      displayName: skill.displayName.trim(),
      level: skill.level as UpsertProfileRequest['skills'][number]['level'],
      yearsExperience:
        skill.yearsExperience === null || Number.isNaN(Number(skill.yearsExperience))
          ? null
          : Number(skill.yearsExperience),
      priority: Number(skill.priority),
    })),
  };
}

export function validateProfileForm(values: ProfileFormValues): ApiErrorDetail[] {
  const request = buildProfileRequest(values);
  const errors: ApiErrorDetail[] = [];

  if (request.targetRoles.length === 0) {
    errors.push({ field: 'targetRolesText', message: 'Add at least one target role.' });
  }

  if (request.totalYearsExperience < 0) {
    errors.push({ field: 'totalYearsExperience', message: 'Experience cannot be negative.' });
  }

  if (request.minimumMatchScore < 0 || request.minimumMatchScore > 100) {
    errors.push({ field: 'minimumMatchScore', message: 'Score must be between 0 and 100.' });
  }

  const normalizedSkills = new Set<string>();
  request.skills.forEach((skill, index) => {
    const normalizedName = normalizeSkillName(skill.displayName);

    if (!skill.displayName) {
      errors.push({ field: `skills.${index}.displayName`, message: 'Skill name is required.' });
    }

    if (normalizedName && normalizedSkills.has(normalizedName)) {
      errors.push({
        field: `skills.${index}.displayName`,
        message: 'Skill names must be unique after normalization.',
      });
    }
    normalizedSkills.add(normalizedName);

    const yearsExperience = skill.yearsExperience ?? null;
    if (yearsExperience !== null && yearsExperience < 0) {
      errors.push({
        field: `skills.${index}.yearsExperience`,
        message: 'Skill experience cannot be negative.',
      });
    }

    if (skill.priority < 1 || skill.priority > 5) {
      errors.push({
        field: `skills.${index}.priority`,
        message: 'Priority must be between 1 and 5.',
      });
    }
  });

  return errors;
}

function lines(value: string): string[] {
  return value
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function nullableText(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizeSkillName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}
