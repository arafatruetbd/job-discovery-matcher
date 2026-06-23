import { CollectorError, type JobSourceConfig, type RawJob } from '@job-matcher/shared';

interface LeverPosting {
  id: string | number;
  text: string;
  hostedUrl: string;
  createdAt: number | string;
  categories?: {
    location?: string | null;
    commitment?: string | null;
    department?: string | null;
    team?: string | null;
  } | null;
  description?: string | null;
  lists?: Array<{
    text?: string | null;
    content?: string | null;
  }> | null;
  salaryDescription?: string | null;
}

export function parseLeverJobs(body: unknown, source: JobSourceConfig): RawJob[] {
  if (!Array.isArray(body)) {
    throw new CollectorError(
      'PARSE_FAILED',
      'Lever response did not match the expected job array shape.',
      false,
    );
  }

  const jobs: RawJob[] = [];

  for (const job of body) {
    if (!isLeverPosting(job)) {
      throw new CollectorError(
        'PARSE_FAILED',
        'Lever response item did not match the expected posting shape.',
        false,
      );
    }

    const descriptionHtml = buildDescriptionHtml(job);

    jobs.push({
      sourceId: source.id,
      externalJobId: String(job.id),
      title: job.text.trim(),
      companyName: getCompanyName(source),
      locationText: normalizeNullableText(job.categories?.location),
      descriptionHtml,
      descriptionText: htmlToText(descriptionHtml),
      salaryText: normalizeNullableText(job.salaryDescription),
      originalUrl: job.hostedUrl,
      canonicalUrl: job.hostedUrl,
      publishedAt: normalizeDate(job.createdAt),
      expiresAt: null,
      rawPayload: job as unknown as Record<string, unknown>,
    });
  }

  return jobs;
}

function isLeverPosting(value: unknown): value is LeverPosting {
  if (!isRecord(value)) {
    return false;
  }

  const idValid = typeof value.id === 'string' || typeof value.id === 'number';
  const textValid = typeof value.text === 'string' && value.text.trim().length > 0;
  const urlValid = typeof value.hostedUrl === 'string' && value.hostedUrl.trim().length > 0;
  const createdAtValid = typeof value.createdAt === 'number' || typeof value.createdAt === 'string';

  if (!idValid || !textValid || !urlValid || !createdAtValid) {
    return false;
  }

  // Categories validation
  if (value.categories !== undefined && value.categories !== null) {
    if (!isRecord(value.categories)) {
      return false;
    }
    const loc = value.categories.location;
    if (loc !== undefined && loc !== null && typeof loc !== 'string') {
      return false;
    }
  }

  // Description validation
  if (
    value.description !== undefined &&
    value.description !== null &&
    typeof value.description !== 'string'
  ) {
    return false;
  }

  // Lists validation
  if (value.lists !== undefined && value.lists !== null) {
    if (!Array.isArray(value.lists)) {
      return false;
    }
    const listsValid = value.lists.every(
      (item) =>
        isRecord(item) &&
        (item.text === undefined || item.text === null || typeof item.text === 'string') &&
        (item.content === undefined || item.content === null || typeof item.content === 'string'),
    );
    if (!listsValid) {
      return false;
    }
  }

  // Salary validation
  if (
    value.salaryDescription !== undefined &&
    value.salaryDescription !== null &&
    typeof value.salaryDescription !== 'string'
  ) {
    return false;
  }

  return true;
}

function getCompanyName(source: JobSourceConfig): string {
  const configuredCompany = source.configuration.companyName;
  return typeof configuredCompany === 'string' && configuredCompany.trim().length > 0
    ? configuredCompany.trim()
    : source.name;
}

function buildDescriptionHtml(job: LeverPosting): string | null {
  let html = job.description?.trim() ?? '';
  if (Array.isArray(job.lists)) {
    for (const list of job.lists) {
      if (list && typeof list === 'object') {
        const title = list.text?.trim() ?? '';
        const content = list.content?.trim() ?? '';
        if (title || content) {
          if (html.length > 0) {
            html += '\n';
          }
          if (title) {
            html += `<h3>${title}</h3>`;
          }
          if (content) {
            html += content;
          }
        }
      }
    }
  }
  return html.trim().length > 0 ? html : null;
}

function htmlToText(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  const withoutTags = value
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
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

  return withoutTags.length > 0 ? withoutTags : null;
}

function normalizeNullableText(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeDate(value: number | string | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === 'number') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  const trimmed = String(value).trim();
  if (trimmed.length === 0) {
    return null;
  }
  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
