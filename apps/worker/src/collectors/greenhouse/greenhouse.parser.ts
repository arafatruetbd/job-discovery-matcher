import { CollectorError, type JobSourceConfig, type RawJob } from '@job-matcher/shared';

interface GreenhouseJob {
  id: number | string;
  title: string;
  absolute_url: string;
  location?: {
    name?: string | null;
  } | null;
  content?: string | null;
  updated_at?: string | null;
  metadata?: unknown;
}

interface GreenhouseResponse {
  jobs: GreenhouseJob[];
}

export function parseGreenhouseJobs(body: unknown, source: JobSourceConfig): RawJob[] {
  if (!isGreenhouseResponse(body)) {
    throw new CollectorError(
      'PARSE_FAILED',
      'Greenhouse response did not match the expected jobs shape.',
      false,
    );
  }

  return body.jobs.map((job) => ({
    sourceId: source.id,
    externalJobId: String(job.id),
    title: job.title.trim(),
    companyName: getCompanyName(source),
    locationText: normalizeNullableText(job.location?.name),
    descriptionHtml: normalizeNullableText(job.content),
    descriptionText: htmlToText(job.content),
    salaryText: findSalaryText(job.metadata),
    originalUrl: job.absolute_url,
    canonicalUrl: job.absolute_url,
    publishedAt: normalizeDate(job.updated_at),
    expiresAt: null,
    rawPayload: job as unknown as Record<string, unknown>,
  }));
}

function isGreenhouseResponse(value: unknown): value is GreenhouseResponse {
  if (!isRecord(value) || !Array.isArray(value.jobs)) {
    return false;
  }

  return value.jobs.every(
    (job) =>
      isRecord(job) &&
      (typeof job.id === 'number' || typeof job.id === 'string') &&
      typeof job.title === 'string' &&
      job.title.trim().length > 0 &&
      typeof job.absolute_url === 'string' &&
      job.absolute_url.trim().length > 0 &&
      (job.location === undefined ||
        job.location === null ||
        (isRecord(job.location) &&
          (job.location.name === undefined ||
            job.location.name === null ||
            typeof job.location.name === 'string'))) &&
      (job.content === undefined || job.content === null || typeof job.content === 'string') &&
      (job.updated_at === undefined ||
        job.updated_at === null ||
        typeof job.updated_at === 'string'),
  );
}

function getCompanyName(source: JobSourceConfig): string {
  const configuredCompany = source.configuration.companyName;
  return typeof configuredCompany === 'string' && configuredCompany.trim().length > 0
    ? configuredCompany.trim()
    : source.name;
}

function findSalaryText(metadata: unknown): string | null {
  if (!Array.isArray(metadata)) {
    return null;
  }

  for (const item of metadata) {
    if (!isRecord(item)) {
      continue;
    }
    const label = typeof item.name === 'string' ? item.name.toLowerCase() : '';
    const value = typeof item.value === 'string' ? item.value.trim() : '';
    if (value.length > 0 && (label.includes('salary') || label.includes('compensation'))) {
      return value;
    }
  }

  return null;
}

function htmlToText(value: string | null | undefined): string | null {
  const withoutTags = value
    ?.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

  return withoutTags && withoutTags.length > 0 ? withoutTags : null;
}

function normalizeNullableText(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeDate(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  if (trimmed.length === 0) {
    return null;
  }

  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
