import { Injectable } from '@nestjs/common';
import type { LanguageLevel, LanguageRequirement } from '@job-matcher/shared';
import {
  ANALYSIS_SCHEMA_VERSION,
  type AnalysisJobInput,
  type JobRequirementsAnalysis,
  type RequirementEvidence,
} from './analysis-types.js';

const KNOWN_SKILLS = [
  ['typescript', 'TypeScript'],
  ['javascript', 'JavaScript'],
  ['node.js', 'Node.js'],
  ['nodejs', 'Node.js'],
  ['nestjs', 'NestJS'],
  ['react', 'React'],
  ['next.js', 'Next.js'],
  ['postgresql', 'PostgreSQL'],
  ['postgres', 'PostgreSQL'],
  ['prisma', 'Prisma'],
  ['docker', 'Docker'],
  ['kubernetes', 'Kubernetes'],
  ['aws', 'AWS'],
  ['gcp', 'GCP'],
  ['azure', 'Azure'],
  ['python', 'Python'],
  ['java', 'Java'],
  ['spring boot', 'Spring Boot'],
  ['graphql', 'GraphQL'],
  ['rest', 'REST'],
  ['sql', 'SQL'],
] as const;

const REQUIRED_MARKERS =
  /\b(required|must|mandatory|need(?:ed)?|erforderlich|vorausgesetzt|pflicht|must-have)\b/i;
const PREFERRED_MARKERS =
  /\b(preferred|plus|nice to have|bonus|wünschenswert|wuenschenswert|von vorteil)\b/i;
const OPTIONAL_MARKERS =
  /\b(optional|not required|nicht erforderlich|keine voraussetzung|not mandatory)\b/i;

@Injectable()
export class DeterministicRequirementsExtractor {
  extract(job: AnalysisJobInput): JobRequirementsAnalysis {
    const text = `${job.title}\n${job.descriptionText}`;
    const evidence: RequirementEvidence[] = [];
    const german = extractGerman(text, evidence);
    const englishRequirement = extractEnglishRequirement(text, evidence);
    const minimumYearsExperience = extractExperience(text, evidence);
    const seniority = extractSeniority(job.title, text, evidence);
    const { requiredSkills, preferredSkills } = extractSkills(text, evidence);

    return {
      requiredSkills,
      preferredSkills,
      germanRequirement: german.requirement,
      germanLevel: german.level,
      englishRequirement,
      minimumYearsExperience,
      seniority,
      employmentType: job.employmentType,
      workplaceType: job.workplaceType,
      educationRequirements: extractEducation(text, evidence),
      evidence,
      confidence: evidence.length > 0 ? 0.82 : 0.55,
      analysisSchemaVersion: ANALYSIS_SCHEMA_VERSION,
      promptVersion: null,
      modelName: null,
    };
  }
}

function extractGerman(
  text: string,
  evidence: RequirementEvidence[],
): { requirement: LanguageRequirement; level: LanguageLevel | null } {
  const noGerman = findSnippet(
    text,
    /\b(no german required|german not required|kein deutsch erforderlich|keine deutschkenntnisse erforderlich)\b/i,
  );
  if (noGerman) {
    evidence.push({ field: 'germanRequirement', value: 'NOT_MENTIONED', snippet: noGerman });
    return { requirement: 'NOT_MENTIONED' as const, level: 'NONE' as const };
  }

  const match = findSnippet(
    text,
    /\b(?:german|deutsch(?:kenntnisse|e)?)[^\n.;:]{0,80}\b(A1|A2|B1|B2|C1|C2|native|muttersprachlich)\b[^\n.;:]{0,80}/i,
  );
  if (!match) {
    return { requirement: 'NOT_MENTIONED' as const, level: null };
  }

  const level = normalizeLanguageLevel(match);
  const requirement: LanguageRequirement = OPTIONAL_MARKERS.test(match)
    ? 'OPTIONAL'
    : PREFERRED_MARKERS.test(match)
      ? 'PREFERRED'
      : REQUIRED_MARKERS.test(match)
        ? 'REQUIRED'
        : 'PREFERRED';
  evidence.push({ field: 'germanRequirement', value: requirement, snippet: match });
  if (level) {
    evidence.push({ field: 'germanLevel', value: level, snippet: match });
  }
  return { requirement, level };
}

function extractEnglishRequirement(text: string, evidence: RequirementEvidence[]) {
  const match = findSnippet(
    text,
    /\b(?:english|englisch)[^\n.;:]{0,80}\b(required|mandatory|preferred|optional|fluent|business fluent|erforderlich|wünschenswert)\b/i,
  );
  if (!match) return 'NOT_MENTIONED' as const;
  const requirement = OPTIONAL_MARKERS.test(match)
    ? 'OPTIONAL'
    : PREFERRED_MARKERS.test(match)
      ? 'PREFERRED'
      : 'REQUIRED';
  evidence.push({ field: 'englishRequirement', value: requirement, snippet: match });
  return requirement;
}

function extractExperience(text: string, evidence: RequirementEvidence[]): number | null {
  const match =
    text.match(
      /\b(\d+(?:[.,]\d+)?)\+?\s*(?:years?|yrs?|jahre)\b[^\n.;:]{0,50}\b(?:experience|erfahrung)\b/i,
    ) ??
    text.match(
      /\b(?:experience|erfahrung)[^\n.;:]{0,50}\b(\d+(?:[.,]\d+)?)\+?\s*(?:years?|yrs?|jahre)\b/i,
    );
  if (!match) return null;
  const years = Number(match[1].replace(',', '.'));
  if (!Number.isFinite(years)) return null;
  evidence.push({
    field: 'minimumYearsExperience',
    value: String(years),
    snippet: trimSnippet(match[0]),
  });
  return years;
}

function extractSeniority(title: string, text: string, evidence: RequirementEvidence[]) {
  const combined = `${title}\n${text}`;
  const patterns = [
    ['WORKING_STUDENT', /\b(working student|werkstudent)\b/i],
    ['INTERN', /\b(internship|intern|praktikum|praktikant)\b/i],
    ['LEAD', /\b(lead|staff|principal)\b/i],
    ['MANAGER', /\b(manager|head of)\b/i],
    ['SENIOR', /\b(senior|sr\.)\b/i],
    ['JUNIOR', /\b(junior|entry level|graduate)\b/i],
    ['MID', /\b(mid-level|mid level|professional)\b/i],
  ] as const;
  for (const [value, pattern] of patterns) {
    const match = findSnippet(combined, pattern);
    if (match) {
      evidence.push({ field: 'seniority', value, snippet: match });
      return value;
    }
  }
  return 'UNKNOWN';
}

function extractSkills(text: string, evidence: RequirementEvidence[]) {
  const requiredSkills: string[] = [];
  const preferredSkills: string[] = [];
  for (const [needle, display] of KNOWN_SKILLS) {
    const pattern = new RegExp(`\\b${escapeRegExp(needle).replace(/\s+/g, '\\s+')}\\b`, 'i');
    const match = findSnippet(text, pattern);
    if (!match) continue;
    const context = skillContext(text, match);
    const target = PREFERRED_MARKERS.test(context.after) ? preferredSkills : requiredSkills;
    addUnique(target, display);
    evidence.push({
      field: target === preferredSkills ? 'preferredSkills' : 'requiredSkills',
      value: display,
      snippet: match,
    });
  }
  return { requiredSkills, preferredSkills };
}

function extractEducation(text: string, evidence: RequirementEvidence[]): string[] {
  const match = findSnippet(
    text,
    /\b(?:degree|bachelor|master|studium|abschluss|computer science|informatik)\b[^\n.;]{0,80}/i,
  );
  if (!match) return [];
  evidence.push({ field: 'educationRequirements', value: match, snippet: match });
  return [match];
}

function normalizeLanguageLevel(value: string): LanguageLevel | null {
  const match = value.match(/\b(A1|A2|B1|B2|C1|C2)\b/i);
  if (match) return match[1].toUpperCase() as LanguageLevel;
  if (/\b(native|muttersprachlich)\b/i.test(value)) return 'NATIVE';
  return null;
}

function findSnippet(text: string, pattern: RegExp): string | null {
  const match = text.match(pattern);
  return match ? trimSnippet(match[0]) : null;
}

function skillContext(text: string, snippet: string): { before: string; after: string } {
  const index = text.toLowerCase().indexOf(snippet.toLowerCase());
  if (index < 0) return { before: snippet, after: snippet };
  const afterWindow = text.slice(index, Math.min(text.length, index + snippet.length + 45));
  return {
    before: text.slice(Math.max(0, index - 100), index + snippet.length),
    after: afterWindow.split(/[.;\n]/, 1)[0],
  };
}

function trimSnippet(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, 240);
}

function addUnique(values: string[], value: string): void {
  if (!values.includes(value)) values.push(value);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
