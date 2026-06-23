import type {
  ApiErrorDetail,
  JobSourceType,
  UpdateJobSourceRequest,
  UpsertJobSourceRequest,
} from '@job-matcher/shared';

const IMPLEMENTED_SOURCE_TYPES: readonly JobSourceType[] = ['GREENHOUSE', 'LEVER'];
const SECRET_KEYS = ['secret', 'password', 'apiKey', 'api_key', 'accessToken', 'access_token'];

export interface SourceValidationResult<T> {
  value: T | null;
  errors: ApiErrorDetail[];
  unsupportedType: boolean;
}

export function validateCreateSourceRequest(
  body: unknown,
): SourceValidationResult<UpsertJobSourceRequest> {
  const base = validateSourceBody(body, false);
  return base as SourceValidationResult<UpsertJobSourceRequest>;
}

export function validateUpdateSourceRequest(
  body: unknown,
): SourceValidationResult<UpdateJobSourceRequest> {
  return validateSourceBody(body, true);
}

function validateSourceBody(
  body: unknown,
  partial: boolean,
): SourceValidationResult<UpdateJobSourceRequest> {
  const errors: ApiErrorDetail[] = [];
  let unsupportedType = false;

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      value: null,
      errors: [{ field: 'body', message: 'Request body must be an object.' }],
      unsupportedType,
    };
  }

  const record = body as Record<string, unknown>;
  const value: UpdateJobSourceRequest = {};

  if (!partial || 'name' in record) {
    const name = typeof record.name === 'string' ? record.name.trim() : '';
    if (!name) {
      errors.push({ field: 'name', message: 'Source name is required.' });
    } else if (name.length > 150) {
      errors.push({ field: 'name', message: 'Source name must be 150 characters or fewer.' });
    } else {
      value.name = name;
    }
  }

  if (!partial || 'type' in record) {
    if (typeof record.type !== 'string') {
      errors.push({ field: 'type', message: 'Source type is required.' });
    } else if (!IMPLEMENTED_SOURCE_TYPES.includes(record.type as JobSourceType)) {
      unsupportedType = true;
    } else {
      value.type = record.type as JobSourceType;
    }
  }

  if (!partial || 'baseUrl' in record) {
    value.baseUrl = nullableString(record.baseUrl);
    if (!value.baseUrl) {
      errors.push({ field: 'baseUrl', message: 'Base URL is required.' });
    } else if (!isValidUrl(value.baseUrl)) {
      errors.push({ field: 'baseUrl', message: 'Base URL must be a valid URL.' });
    }
  }

  if ('enabled' in record) {
    if (typeof record.enabled !== 'boolean') {
      errors.push({ field: 'enabled', message: 'Enabled must be a boolean.' });
    } else {
      value.enabled = record.enabled;
    }
  } else if (!partial) {
    value.enabled = true;
  }

  if ('schedule' in record) {
    value.schedule = nullableString(record.schedule);
    if (value.schedule && !isPlausibleCron(value.schedule)) {
      errors.push({
        field: 'schedule',
        message: 'Schedule must be a valid five-field cron expression.',
      });
    }
  } else if (!partial) {
    value.schedule = null;
  }

  if ('configuration' in record) {
    if (!isPlainObject(record.configuration)) {
      errors.push({ field: 'configuration', message: 'Configuration must be an object.' });
    } else if (containsSecretKey(record.configuration)) {
      errors.push({
        field: 'configuration',
        message: 'Configuration must not include secret fields.',
      });
    } else {
      value.configuration = record.configuration;
    }
  } else if (!partial) {
    value.configuration = {};
  }

  if ((value.type ?? record.type) === 'GREENHOUSE') {
    const configuration = value.configuration ?? {};
    if ((!partial || 'configuration' in record) && typeof configuration.boardToken !== 'string') {
      errors.push({
        field: 'configuration.boardToken',
        message: 'Greenhouse configuration requires boardToken.',
      });
    }
  }

  if ((value.type ?? record.type) === 'LEVER') {
    const configuration = value.configuration ?? {};
    if ((!partial || 'configuration' in record) && typeof configuration.siteId !== 'string') {
      errors.push({
        field: 'configuration.siteId',
        message: 'Lever configuration requires siteId.',
      });
    }
  }

  return { value: errors.length === 0 && !unsupportedType ? value : null, errors, unsupportedType };
}

function nullableString(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  return typeof value === 'string' ? value.trim() || null : null;
}

function isValidUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isPlausibleCron(value: string): boolean {
  const fields = value.trim().split(/\s+/);
  return fields.length === 5 && fields.every((field) => /^[\d*/,-]+$/.test(field));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function containsSecretKey(value: Record<string, unknown>): boolean {
  return Object.keys(value).some((key) =>
    SECRET_KEYS.some((secretKey) => key.toLowerCase() === secretKey.toLowerCase()),
  );
}
