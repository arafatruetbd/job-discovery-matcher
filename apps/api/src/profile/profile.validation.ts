import { normalizeSkillName } from '@job-matcher/database';
import type {
  ApiErrorDetail,
  EmploymentType,
  GermanFilterPreference,
  LanguageLevel,
  SkillLevel,
  UpsertProfileRequest,
  WorkAuthorization,
  WorkplaceType,
} from '@job-matcher/shared';

const LANGUAGE_LEVELS: readonly LanguageLevel[] = [
  'NONE',
  'A1',
  'A2',
  'B1',
  'B2',
  'C1',
  'C2',
  'NATIVE',
  'UNKNOWN',
];

const EMPLOYMENT_TYPES: readonly EmploymentType[] = [
  'FULL_TIME',
  'PART_TIME',
  'WORKING_STUDENT',
  'INTERNSHIP',
  'CONTRACT',
  'TEMPORARY',
  'UNKNOWN',
];

const WORKPLACE_TYPES: readonly WorkplaceType[] = ['REMOTE', 'HYBRID', 'ONSITE', 'UNKNOWN'];

const SKILL_LEVELS: readonly SkillLevel[] = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT'];

const WORK_AUTHORIZATIONS: readonly WorkAuthorization[] = [
  'AUTHORIZED_GERMANY',
  'STUDENT_RESIDENCE',
  'REQUIRES_SPONSORSHIP',
  'NOT_SPECIFIED',
];

const GERMAN_FILTER_PREFERENCES: readonly GermanFilterPreference[] = [
  'HIDE_INCOMPATIBLE',
  'SHOW_WITH_WARNING',
  'SHOW_ALL',
];

export interface ProfileValidationResult {
  value: UpsertProfileRequest | null;
  errors: ApiErrorDetail[];
}

export function validateProfileRequest(body: unknown): ProfileValidationResult {
  const errors: ApiErrorDetail[] = [];

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      value: null,
      errors: [{ field: 'body', message: 'Request body must be an object.' }],
    };
  }

  const record = body as Record<string, unknown>;
  const value: UpsertProfileRequest = {
    displayName: optionalString(record.displayName),
    currentLocation: optionalString(record.currentLocation),
    totalYearsExperience: numberValue(record.totalYearsExperience),
    germanLevel: enumValue(record.germanLevel, LANGUAGE_LEVELS),
    englishLevel: enumValue(record.englishLevel, LANGUAGE_LEVELS),
    workAuthorization: enumValue(record.workAuthorization, WORK_AUTHORIZATIONS),
    targetRoles: stringArray(record.targetRoles),
    preferredEmploymentTypes: enumArray(record.preferredEmploymentTypes, EMPLOYMENT_TYPES),
    preferredLocations: stringArray(record.preferredLocations),
    preferredWorkplaceTypes: enumArray(record.preferredWorkplaceTypes, WORKPLACE_TYPES),
    minimumMatchScore: numberValue(record.minimumMatchScore),
    germanFilterPreference: enumValue(record.germanFilterPreference, GERMAN_FILTER_PREFERENCES),
    skills: [],
  };

  if (value.targetRoles.length === 0) {
    errors.push({ field: 'targetRoles', message: 'At least one target role is required.' });
  }

  if (!isFiniteNumber(value.totalYearsExperience) || value.totalYearsExperience < 0) {
    errors.push({ field: 'totalYearsExperience', message: 'Must be greater than or equal to 0.' });
  }

  if (!LANGUAGE_LEVELS.includes(value.germanLevel)) {
    errors.push({ field: 'germanLevel', message: 'Unsupported language level.' });
  }

  if (!LANGUAGE_LEVELS.includes(value.englishLevel)) {
    errors.push({ field: 'englishLevel', message: 'Unsupported language level.' });
  }

  if (!WORK_AUTHORIZATIONS.includes(value.workAuthorization)) {
    errors.push({ field: 'workAuthorization', message: 'Unsupported work authorization.' });
  }

  if (!GERMAN_FILTER_PREFERENCES.includes(value.germanFilterPreference)) {
    errors.push({
      field: 'germanFilterPreference',
      message: 'Unsupported German filter preference.',
    });
  }

  if (
    !isInteger(value.minimumMatchScore) ||
    value.minimumMatchScore < 0 ||
    value.minimumMatchScore > 100
  ) {
    errors.push({ field: 'minimumMatchScore', message: 'Must be an integer between 0 and 100.' });
  }

  if (!Array.isArray(record.skills)) {
    errors.push({ field: 'skills', message: 'Skills must be an array.' });
  } else {
    const normalizedSkillNames = new Set<string>();

    value.skills = record.skills.map((skill, index) => {
      const skillRecord =
        skill && typeof skill === 'object' ? (skill as Record<string, unknown>) : {};
      const displayName =
        typeof skillRecord.displayName === 'string' ? skillRecord.displayName.trim() : '';
      const normalizedName = normalizeSkillName(displayName);
      const level = enumValue(skillRecord.level, SKILL_LEVELS);
      const yearsExperience =
        skillRecord.yearsExperience === null || skillRecord.yearsExperience === undefined
          ? null
          : numberValue(skillRecord.yearsExperience);
      const priority = numberValue(skillRecord.priority);

      if (!displayName) {
        errors.push({ field: `skills.${index}.displayName`, message: 'Skill name is required.' });
      }

      if (normalizedName && normalizedSkillNames.has(normalizedName)) {
        errors.push({
          field: `skills.${index}.displayName`,
          message: 'Skill names must be unique after normalization.',
        });
      }
      normalizedSkillNames.add(normalizedName);

      if (!SKILL_LEVELS.includes(level)) {
        errors.push({ field: `skills.${index}.level`, message: 'Unsupported skill level.' });
      }

      if (yearsExperience !== null && (!isFiniteNumber(yearsExperience) || yearsExperience < 0)) {
        errors.push({
          field: `skills.${index}.yearsExperience`,
          message: 'Skill experience cannot be negative.',
        });
      }

      if (!isInteger(priority) || priority < 1 || priority > 5) {
        errors.push({
          field: `skills.${index}.priority`,
          message: 'Priority must be between 1 and 5.',
        });
      }

      return {
        displayName,
        level,
        yearsExperience,
        priority,
      };
    });
  }

  if (hasUnsupportedEnumArrayValue(record.preferredEmploymentTypes, EMPLOYMENT_TYPES)) {
    errors.push({
      field: 'preferredEmploymentTypes',
      message: 'Contains unsupported employment type.',
    });
  }

  if (hasUnsupportedEnumArrayValue(record.preferredWorkplaceTypes, WORKPLACE_TYPES)) {
    errors.push({
      field: 'preferredWorkplaceTypes',
      message: 'Contains unsupported workplace type.',
    });
  }

  return { value: errors.length === 0 ? value : null, errors };
}

function optionalString(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  return typeof value === 'string' ? value.trim() : null;
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);
}

function enumArray<T extends string>(value: unknown, allowed: readonly T[]): T[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is T => typeof item === 'string' && allowed.includes(item as T));
}

function enumValue<T extends string>(value: unknown, allowed: readonly T[]): T {
  return typeof value === 'string' && allowed.includes(value as T) ? (value as T) : ('' as T);
}

function numberValue(value: unknown): number {
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    return Number(value);
  }
  return Number.NaN;
}

function isFiniteNumber(value: number): boolean {
  return Number.isFinite(value);
}

function isInteger(value: number): boolean {
  return Number.isInteger(value);
}

function hasUnsupportedEnumArrayValue<T extends string>(
  value: unknown,
  allowed: readonly T[],
): boolean {
  if (!Array.isArray(value)) {
    return false;
  }
  return value.some((item) => typeof item !== 'string' || !allowed.includes(item as T));
}
