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
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json() as Promise<T>;
}

async function fetchNoContent(path: string, init?: RequestInit): Promise<void> {
  const response = await fetch(`${API_BASE_URL}${path}`, init);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
}
