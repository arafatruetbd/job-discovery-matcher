import type {
  CollectorRunDetailResponse,
  CollectorRunListResponse,
  CollectorRunQueuedResponse,
  DashboardSummaryResponse,
  JobDetailResponse,
  JobHiddenStateResponse,
  JobListResponse,
  JobSavedStateResponse,
  JobSourceListResponse,
  JobSourceResponse,
  UpdateJobSourceRequest,
  UpsertJobSourceRequest,
  CandidateProfileResponse,
  UpsertProfileRequest,
  ApiErrorResponse,
} from '@job-matcher/shared';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001/api/v1';

export async function fetchDashboardSummary(): Promise<DashboardSummaryResponse> {
  return fetchJson<DashboardSummaryResponse>('/dashboard/summary');
}

export async function fetchJobs(search: URLSearchParams | string = ''): Promise<JobListResponse> {
  const suffix = search.toString();
  return fetchJson<JobListResponse>(`/jobs${suffix ? `?${suffix}` : ''}`);
}

export async function fetchJob(jobId: string): Promise<JobDetailResponse> {
  return fetchJson<JobDetailResponse>(`/jobs/${jobId}`);
}

export async function fetchSources(): Promise<JobSourceListResponse> {
  return fetchJson<JobSourceListResponse>('/job-sources');
}

export async function createSource(input: UpsertJobSourceRequest): Promise<JobSourceResponse> {
  return fetchJson<JobSourceResponse>('/job-sources', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export async function updateSource(
  sourceId: string,
  input: UpdateJobSourceRequest,
): Promise<JobSourceResponse> {
  return fetchJson<JobSourceResponse>(`/job-sources/${sourceId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export async function queueSourceRun(sourceId: string): Promise<CollectorRunQueuedResponse> {
  return fetchJson<CollectorRunQueuedResponse>(`/job-sources/${sourceId}/run`, { method: 'POST' });
}

export async function fetchCollectorRuns(
  search: URLSearchParams | string = '',
): Promise<CollectorRunListResponse> {
  const suffix = search.toString();
  return fetchJson<CollectorRunListResponse>(`/collector-runs${suffix ? `?${suffix}` : ''}`);
}

export async function fetchCollectorRun(runId: string): Promise<CollectorRunDetailResponse> {
  return fetchJson<CollectorRunDetailResponse>(`/collector-runs/${runId}`);
}

export async function retryCollectorRun(runId: string): Promise<CollectorRunQueuedResponse> {
  return fetchJson<CollectorRunQueuedResponse>(`/collector-runs/${runId}/retry`, {
    method: 'POST',
  });
}

export async function saveJob(jobId: string): Promise<JobSavedStateResponse> {
  return fetchJson<JobSavedStateResponse>(`/jobs/${jobId}/save`, { method: 'POST' });
}

export async function unsaveJob(jobId: string): Promise<void> {
  await fetchNoContent(`/jobs/${jobId}/save`, { method: 'DELETE' });
}

export async function hideJob(jobId: string): Promise<JobHiddenStateResponse> {
  return fetchJson<JobHiddenStateResponse>(`/jobs/${jobId}/hide`, { method: 'POST' });
}

export async function unhideJob(jobId: string): Promise<void> {
  await fetchNoContent(`/jobs/${jobId}/hide`, { method: 'DELETE' });
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, init);
  if (!response.ok) {
    throw new ApiRequestError(await toApiError(response), response.status);
  }
  return response.json() as Promise<T>;
}

async function fetchNoContent(path: string, init?: RequestInit): Promise<void> {
  const response = await fetch(`${API_BASE_URL}${path}`, init);
  if (!response.ok) {
    throw new ApiRequestError(await toApiError(response), response.status);
  }
}

export class ProfileMissingError extends Error {}

export class ApiRequestError extends Error {
  constructor(
    readonly response: ApiErrorResponse,
    readonly status?: number,
  ) {
    super(response.message);
    this.name = 'ApiRequestError';
  }
}

export function getApiErrorMessage(error: unknown, fallback = 'The request failed.'): string {
  if (error instanceof ApiRequestError) {
    return formatApiError(error.response);
  }
  if (error instanceof Error) {
    return error.message;
  }
  return fallback;
}

export async function fetchProfile(): Promise<CandidateProfileResponse> {
  const response = await fetch(`${API_BASE_URL}/profile`);
  if (response.status === 404) {
    const apiError = await toApiError(response);
    if (apiError.errorCode === 'PROFILE_NOT_CONFIGURED') {
      throw new ProfileMissingError();
    }
    throw new ApiRequestError(apiError, response.status);
  }
  if (!response.ok) {
    throw new ApiRequestError(await toApiError(response), response.status);
  }
  return response.json() as Promise<CandidateProfileResponse>;
}

export async function saveProfile(payload: UpsertProfileRequest): Promise<CandidateProfileResponse> {
  const response = await fetch(`${API_BASE_URL}/profile`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new ApiRequestError(await toApiError(response), response.status);
  }

  return response.json() as Promise<CandidateProfileResponse>;
}

export async function resetProfile(): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/profile`, { method: 'DELETE' });
  if (!response.ok) {
    throw new ApiRequestError(await toApiError(response), response.status);
  }
}

async function toApiError(response: Response): Promise<ApiErrorResponse> {
  try {
    const body = (await response.json()) as Partial<ApiErrorResponse>;
    return {
      errorCode: typeof body.errorCode === 'string' ? body.errorCode : fallbackErrorCode(response),
      message:
        typeof body.message === 'string' && body.message.trim()
          ? body.message
          : `Request failed with status ${response.status}.`,
      requestId:
        typeof body.requestId === 'string' && body.requestId.trim()
          ? body.requestId
          : 'req_unavailable',
      timestamp:
        typeof body.timestamp === 'string' && body.timestamp.trim()
          ? body.timestamp
          : new Date().toISOString(),
      details: Array.isArray(body.details) ? body.details : undefined,
    };
  } catch {
    return {
      errorCode: fallbackErrorCode(response),
      message: `Request failed with status ${response.status}.`,
      requestId: 'req_unavailable',
      timestamp: new Date().toISOString(),
    };
  }
}

function fallbackErrorCode(response: Response): string {
  if (response.status === 404) return 'RESOURCE_NOT_FOUND';
  if (response.status === 409) return 'CONFLICT';
  if (response.status === 422) return 'VALIDATION_ERROR';
  if (response.status === 503) return 'SERVICE_UNAVAILABLE';
  return 'INTERNAL_ERROR';
}

function formatApiError(error: ApiErrorResponse): string {
  const details = error.details
    ?.map((detail) => {
      const field = detail.field ? `${detail.field}: ` : '';
      return `${field}${detail.message}`;
    })
    .filter(Boolean);

  if (details?.length) {
    return `${error.message} ${details.join(' ')}`;
  }
  return error.message;
}
