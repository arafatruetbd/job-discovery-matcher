'use client';

import type {
  JobSourceResponse,
  JobSourceType,
  UpdateJobSourceRequest,
  UpsertJobSourceRequest,
} from '@job-matcher/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { useState, useMemo } from 'react';
import {
  createSource,
  fetchSources,
  getApiErrorMessage,
  queueSourceRun,
  updateSource,
  fetchJobs,
  fetchCollectorRuns,
} from '../../lib/jobs-api';
import { AppShell } from '../../components/AppShell';
import { PageContainer } from '../../components/PageContainer';
import { PageHeader } from '../../components/PageHeader';
import { Card } from '../../components/Card';
import { StatusBadge } from '../../components/StatusBadge';
import { DataTable } from '../../components/DataTable';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';

type SourceFormType = Extract<JobSourceType, 'GREENHOUSE' | 'LEVER'>;

const sourceTypes: SourceFormType[] = ['GREENHOUSE', 'LEVER'];

const defaultConfiguration = {
  GREENHOUSE: '{\n  "boardToken": ""\n}',
  LEVER: '{\n  "siteId": ""\n}',
} satisfies Record<SourceFormType, string>;

export function SourcesPageClient() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingSourceId, setEditingSourceId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    type: 'GREENHOUSE' as SourceFormType,
    baseUrl: '',
    schedule: '',
    enabled: true,
    configuration: defaultConfiguration.GREENHOUSE,
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const sourcesQuery = useQuery({
    queryKey: ['sources'],
    queryFn: fetchSources,
  });

  const jobsQuery = useQuery({
    queryKey: ['jobs', 'dashboard-all-sources-and-skills'],
    queryFn: () => fetchJobs('pageSize=100'),
  });

  const runsQuery = useQuery({
    queryKey: ['collector-runs'],
    queryFn: () => fetchCollectorRuns('pageSize=100'),
  });

  const createMutation = useMutation({
    mutationFn: (input: UpsertJobSourceRequest) => {
      setActionError(null);
      return createSource(input);
    },
    onSuccess: () => {
      resetForm();
      setFormError(null);
      setShowForm(false);
      invalidateSourceRelatedQueries();
    },
    onError: (error) => setFormError(getApiErrorMessage(error, 'Source could not be created.')),
  });

  const updateMutation = useMutation({
    mutationFn: ({ sourceId, input }: { sourceId: string; input: UpdateJobSourceRequest }) => {
      setActionError(null);
      return updateSource(sourceId, input);
    },
    onSuccess: () => {
      resetForm();
      setFormError(null);
      setShowForm(false);
      invalidateSourceRelatedQueries();
    },
    onError: (error) => setFormError(getApiErrorMessage(error, 'Source could not be updated.')),
  });

  const toggleMutation = useMutation({
    mutationFn: async (source: JobSourceResponse) => {
      setActionError(null);
      return updateSource(source.id, {
        enabled: !source.enabled,
      });
    },
    onSuccess: () => invalidateSourceRelatedQueries(),
    onError: (error: unknown) =>
      setActionError(getApiErrorMessage(error, 'Source status could not be updated.')),
  });

  const runMutation = useMutation({
    mutationFn: (sourceId: string) => {
      setActionError(null);
      return queueSourceRun(sourceId);
    },
    onSuccess: () => {
      invalidateSourceRelatedQueries();
    },
    onError: (error: unknown) =>
      setActionError(getApiErrorMessage(error, 'Source run could not be queued.')),
  });

  function invalidateSourceRelatedQueries() {
    void queryClient.invalidateQueries({ queryKey: ['sources'] });
    void queryClient.invalidateQueries({ queryKey: ['collector-runs'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
  }

  function resetForm() {
    setEditingSourceId(null);
    setForm({
      name: '',
      type: 'GREENHOUSE',
      baseUrl: '',
      schedule: '',
      enabled: true,
      configuration: defaultConfiguration.GREENHOUSE,
    });
  }

  function showAddForm() {
    setActionError(null);
    setFormError(null);
    resetForm();
    setShowForm(true);
  }

  function showEditForm(source: JobSourceResponse) {
    setActionError(null);
    setFormError(null);
    setEditingSourceId(source.id);
    setForm({
      name: source.name,
      type: sourceTypes.includes(source.type as SourceFormType)
        ? (source.type as SourceFormType)
        : 'GREENHOUSE',
      baseUrl: source.baseUrl ?? '',
      schedule: source.schedule ?? '',
      enabled: source.enabled,
      configuration: JSON.stringify(source.configuration ?? {}, null, 2),
    });
    setShowForm(true);
  }

  // Calculate job counts by source from all jobs query
  const sourceJobCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    jobsQuery.data?.items.forEach((job) => {
      const sid = job.preferredSource?.sourceId;
      if (sid) {
        counts[sid] = (counts[sid] || 0) + 1;
      }
    });
    return counts;
  }, [jobsQuery.data]);

  // Find the most recent run for each source
  const sourceLastRuns = useMemo(() => {
    const runs: Record<string, any> = {};
    runsQuery.data?.items.forEach((run) => {
      const sid = run.sourceId || run.source?.id;
      if (sid && !runs[sid]) {
        runs[sid] = run;
      }
    });
    return runs;
  }, [runsQuery.data]);

  function submitSource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setActionError(null);

    let configuration: Record<string, unknown>;
    try {
      const parsed = JSON.parse(form.configuration) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Configuration JSON must be an object.');
      }
      configuration = parsed as Record<string, unknown>;
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Configuration JSON is invalid.');
      return;
    }

    const input: UpsertJobSourceRequest = {
      name: form.name,
      type: form.type,
      baseUrl: form.baseUrl || null,
      schedule: form.schedule || null,
      enabled: form.enabled,
      configuration,
    };
    if (editingSourceId) {
      updateMutation.mutate({ sourceId: editingSourceId, input });
    } else {
      createMutation.mutate(input);
    }
  }

  function changeType(type: SourceFormType) {
    setForm((current) => ({
      ...current,
      type,
      configuration: defaultConfiguration[type],
    }));
  }

  const formatSchedule = (cron: string | null) => {
    if (!cron) return 'Manual';
    if (cron === '0 */6 * * *') return 'Every 6 hours';
    if (cron === '0 0 * * *') return 'Daily';
    return cron;
  };

  const columns = [
    {
      header: 'Source',
      key: 'name',
      render: (source: JobSourceResponse) => {
        const config = source.configuration as any;
        const tokenVal = config.boardToken || config.siteId || '';
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <span style={{ fontWeight: 700 }}>{source.name}</span>
            <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>
              {source.type.toLowerCase()}/{tokenVal}
            </span>
          </div>
        );
      },
    },
    {
      header: 'Type',
      key: 'type',
      render: (source: JobSourceResponse) => <span>{formatEnum(source.type)}</span>,
    },
    {
      header: 'Status',
      key: 'status',
      render: (source: JobSourceResponse) => (
        <StatusBadge status={source.enabled ? 'ACTIVE' : 'INACTIVE'} />
      ),
    },
    {
      header: 'Schedule',
      key: 'schedule',
      render: (source: JobSourceResponse) => <span>{formatSchedule(source.schedule)}</span>,
    },
    {
      header: 'Last Run',
      key: 'lastRun',
      render: (source: JobSourceResponse) => {
        const run = sourceLastRuns[source.id];
        if (!run) return <span>Never</span>;
        const time = formatDateFull(run.finishedAt || run.createdAt);
        return (
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <span style={{ fontSize: '13px' }}>{time}</span>
            <StatusBadge status={run.status} />
          </div>
        );
      },
    },
    {
      header: 'Jobs',
      key: 'jobs',
      render: (source: JobSourceResponse) => (
        <span style={{ fontWeight: 700 }}>{sourceJobCounts[source.id] ?? 0}</span>
      ),
    },
    {
      header: 'Actions',
      key: 'actions',
      render: (source: JobSourceResponse) => {
        const isRunning = Boolean(source.activeRun);
        return (
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              className="secondary-button"
              type="button"
              disabled={createMutation.isPending || updateMutation.isPending}
              onClick={() => showEditForm(source)}
              style={{ padding: '6px 12px', fontSize: '12.5px' }}
            >
              Edit
            </button>
            <button
              className="primary-button"
              type="button"
              disabled={!source.enabled || isRunning || runMutation.isPending}
              onClick={() => runMutation.mutate(source.id)}
              style={{ padding: '6px 12px', fontSize: '12.5px' }}
            >
              {isRunning ? 'Running...' : 'Run Now'}
            </button>
            <button
              className="secondary-button"
              type="button"
              disabled={toggleMutation.isPending}
              onClick={() => toggleMutation.mutate(source)}
              style={{ padding: '6px 12px', fontSize: '12.5px' }}
            >
              {source.enabled ? 'Disable' : 'Enable'}
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <AppShell>
      <PageContainer>
        <PageHeader
          title="Job Sources"
          description="Configure and manage job sources."
          action={
            <button
              className="primary-button"
              type="button"
              onClick={() => {
                if (showForm) {
                  setShowForm(false);
                  setFormError(null);
                  resetForm();
                } else {
                  showAddForm();
                }
              }}
            >
              {showForm ? 'Close Form' : '+ Add Source'}
            </button>
          }
        />

        {actionError && (
          <div className="inline-alert danger" role="alert" style={{ marginBottom: '20px' }}>
            {actionError}
          </div>
        )}

        {showForm && (
          <Card title={editingSourceId ? 'Edit Source' : 'Add Source'}>
            {formError && (
              <div className="inline-alert danger" role="alert" style={{ marginBottom: '16px' }}>
                {formError}
              </div>
            )}
            <form onSubmit={submitSource} style={{ display: 'grid', gap: '20px' }}>
              <div className="form-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px' }}>
                <label className="field">
                  <span>Name</span>
                  <input
                    required
                    value={form.name}
                    placeholder="e.g. My Lever Board"
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                  />
                </label>
                <label className="field">
                  <span>Type</span>
                  <select
                    value={form.type}
                    onChange={(event) => changeType(event.target.value as SourceFormType)}
                  >
                    {sourceTypes.map((t) => (
                      <option key={t} value={t}>
                        {formatEnum(t)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Base URL</span>
                  <input
                    type="url"
                    placeholder="Optional URL"
                    value={form.baseUrl}
                    onChange={(event) => setForm({ ...form, baseUrl: event.target.value })}
                  />
                </label>
                <label className="field">
                  <span>Schedule (Cron)</span>
                  <input
                    placeholder="e.g. 0 */6 * * * (Optional)"
                    value={form.schedule}
                    onChange={(event) => setForm({ ...form, schedule: event.target.value })}
                  />
                </label>
              </div>

              <label className="field checkbox-field" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={form.enabled}
                  onChange={(event) => setForm({ ...form, enabled: event.target.checked })}
                  style={{ width: 'auto' }}
                />
                <span>Enabled</span>
              </label>

              <label className="field">
                <span>Configuration (JSON)</span>
                <textarea
                  required
                  rows={4}
                  value={form.configuration}
                  onChange={(event) => setForm({ ...form, configuration: event.target.value })}
                />
              </label>

              <div className="form-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', borderTop: '1px solid #e2e8f0', paddingTop: '16px' }}>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setFormError(null);
                    resetForm();
                  }}
                >
                  Cancel
                </button>
                <button
                  className="primary-button"
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                >
                  {createMutation.isPending || updateMutation.isPending
                    ? 'Saving...'
                    : editingSourceId
                      ? 'Save Changes'
                      : 'Add Source'}
                </button>
              </div>
            </form>
          </Card>
        )}

        <Card>
          {sourcesQuery.isLoading && <LoadingSkeleton type="table" rows={4} />}
          {sourcesQuery.isError && (
            <div className="inline-alert danger" role="alert">
              Job sources could not be loaded.
            </div>
          )}
          {!sourcesQuery.isLoading && !sourcesQuery.isError && (
            <DataTable
              columns={columns}
              data={sourcesQuery.data?.items ?? []}
              keyExtractor={(source) => source.id}
              emptyState={
                <div style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>
                  No job sources configured yet. Click "+ Add Source" to register one.
                </div>
              }
            />
          )}
        </Card>
      </PageContainer>
    </AppShell>
  );
}

function formatDateFull(value: string): string {
  try {
    return new Intl.DateTimeFormat('en', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(value));
  } catch {
    return value;
  }
}

function formatEnum(value: string): string {
  if (!value) return '';
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}
