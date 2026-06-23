import { createHash } from 'node:crypto';
import type { EmploymentType, NormalizedJob, RawJob, WorkplaceType } from '@job-matcher/shared';

export class JobNormalizationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'JobNormalizationError';
  }
}

export function normalizeRawJob(raw: RawJob, collectedAt = new Date()): NormalizedJob {
  const title = requireText(raw.title, 'title');
  const companyName = requireText(raw.companyName, 'company');
  const originalUrl = requireText(raw.originalUrl, 'URL');
  const canonicalUrl = normalizeCanonicalUrl(raw.canonicalUrl || originalUrl);
  const descriptionText = sanitizeDescription(raw.descriptionText ?? raw.descriptionHtml ?? '');
  const locationText = normalizeNullableDisplayText(raw.locationText);
  const normalizedTitle = normalizeComparisonText(title);
  const normalizedCompanyName = normalizeComparisonText(companyName);
  const normalizedLocation = locationText ? normalizeComparisonText(locationText) : null;
  const employmentType = normalizeEmploymentType([title, descriptionText].join(' '));
  const workplaceType = normalizeWorkplaceType(
    [locationText ?? '', title, descriptionText].join(' '),
  );

  return {
    sourceId: requireText(raw.sourceId, 'source'),
    externalJobId: normalizeNullableDisplayText(raw.externalJobId),
    title,
    normalizedTitle,
    companyName,
    normalizedCompanyName,
    locationText,
    normalizedLocation,
    descriptionText,
    employmentType,
    workplaceType,
    salaryMin: null,
    salaryMax: null,
    currency: null,
    originalUrl,
    canonicalUrl,
    publishedAt: normalizeDate(raw.publishedAt),
    expiresAt: normalizeDate(raw.expiresAt),
    collectedAt: collectedAt.toISOString(),
    contentHash: contentHash(
      normalizedTitle,
      normalizedCompanyName,
      normalizedLocation,
      descriptionText,
    ),
    rawPayload: raw.rawPayload,
  };
}

export function normalizeCanonicalUrl(value: string): string {
  const trimmed = requireText(value, 'URL');

  try {
    const url = new URL(trimmed);
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) {
      if (isTrackingParam(key)) {
        url.searchParams.delete(key);
      }
    }
    url.searchParams.sort();
    if (url.pathname.length > 1) {
      url.pathname = url.pathname.replace(/\/+$/, '');
    }
    return url.toString();
  } catch {
    return trimmed.split('#')[0].trim();
  }
}

export function sanitizeDescription(value: string): string {
  const withoutUnsafeBlocks = value
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ');
  const text = decodeHtmlEntities(withoutUnsafeBlocks.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .trim();
  return text.length > 0 ? text : '';
}

export function normalizeComparisonText(value: string): string {
  return decodeHtmlEntities(value)
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function contentHash(
  normalizedTitle: string,
  normalizedCompanyName: string,
  normalizedLocation: string | null,
  descriptionText: string,
): string {
  return createHash('sha256')
    .update(
      [
        normalizedTitle,
        normalizedCompanyName,
        normalizedLocation ?? '',
        normalizeComparisonText(descriptionText),
      ].join('\n'),
    )
    .digest('hex');
}

function normalizeEmploymentType(text: string): EmploymentType {
  const normalized = normalizeComparisonText(text);
  if (/\b(working student|werkstudent|werkstudentin)\b/.test(normalized)) {
    return 'WORKING_STUDENT';
  }
  if (/\b(intern|internship|praktikum|praktikant)\b/.test(normalized)) {
    return 'INTERNSHIP';
  }
  if (/\b(part time|teilzeit)\b/.test(normalized)) {
    return 'PART_TIME';
  }
  if (/\b(contract|contractor|freelance|freelancer)\b/.test(normalized)) {
    return 'CONTRACT';
  }
  if (/\b(temporary|befristet)\b/.test(normalized)) {
    return 'TEMPORARY';
  }
  if (/\b(full time|fulltime|vollzeit)\b/.test(normalized)) {
    return 'FULL_TIME';
  }
  return 'UNKNOWN';
}

function normalizeWorkplaceType(text: string): WorkplaceType {
  const normalized = normalizeComparisonText(text);
  if (/\b(remote|home office|homeoffice)\b/.test(normalized)) {
    return 'REMOTE';
  }
  if (/\b(hybrid)\b/.test(normalized)) {
    return 'HYBRID';
  }
  if (/\b(onsite|on site|vor ort)\b/.test(normalized)) {
    return 'ONSITE';
  }
  return 'UNKNOWN';
}

function requireText(value: string | null | undefined, field: string): string {
  const trimmed = value?.trim() ?? '';
  if (trimmed.length === 0) {
    throw new JobNormalizationError(`Raw job is missing required ${field}.`);
  }
  return trimmed;
}

function normalizeNullableDisplayText(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed.replace(/\s+/g, ' ') : null;
}

function normalizeDate(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  if (trimmed.length === 0) {
    return null;
  }
  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'");
}

function isTrackingParam(key: string): boolean {
  const lower = key.toLowerCase();
  return (
    lower.startsWith('utm_') ||
    ['gh_src', 'source', 'ref', 'referrer', 'fbclid', 'gclid', 'msclkid'].includes(lower)
  );
}
