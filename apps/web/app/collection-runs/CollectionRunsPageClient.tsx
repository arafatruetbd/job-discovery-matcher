'use client';

import type {
  CollectorRunDetailResponse,
  CollectorRunSummaryResponse,
  JobSourceResponse,
} from '@job-matcher/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  fetchCollectorRun,
  fetchCollectorRuns,
  fetchSources,
  getApiErrorMessage,
  queueSourceRun,
  retryCollectorRun,
} from '../../lib/jobs-api';
import { AppShell } from '../../components/AppShell';
import { PageContainer } from '../../components/PageContainer';
import { PageHeader } from '../../components/PageHeader';
import { Card } from '../../components/Card';
import { StatusBadge } from '../../components/StatusBadge';
import { DataTable } from '../../components/DataTable';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';

const statuses = ['PENDING', 'RUNNING', 'COMPLETED', 'PARTIAL', 'FAILED', 'CANCELLED'];
const triggerTypes = ['MANUAL', 'SCHEDULED', 'RETRY'];

export function CollectionRunsPageClient() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const currentSearch = searchParams.toString();

  const [inspectRunId, setInspectRunId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [retryError, setRetryError] = useState<string | null>(null);

  // Fetch all configured job sources for filter dropdowns
  const sourcesQuery = useQuery({
    queryKey: ['sources'],
    queryFn: fetchSources,
  });

  const runsQuery = useQuery({
    queryKey: ['collector-runs', currentSearch],
    queryFn: () => fetchCollectorRuns(currentSearch),
    refetchInterval: (query) =>
      hasActiveRuns(query.state.data?.items ?? []) ? 5000 : false,
  });

  const detailQuery = useQuery({
    queryKey: ['collector-run', inspectRunId],
    queryFn: () => fetchCollectorRun(inspectRunId ?? ''),
    enabled: Boolean(inspectRunId),
    refetchInterval: (query) =>
      isRunActive(query.state.data?.status) ? 7000 : false,
  });

  const isAnyRunActive = useMemo(
    () => hasActiveRuns(runsQuery.data?.items ?? []),
    [runsQuery.data],
  );

  useEffect(() => {
    if (!inspectRunId) return;
    setRetryError(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspectRunId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [inspectRunId]);

  const retryMutation = useMutation({
    mutationFn: retryCollectorRun,
    onSuccess: () => {
      setRetryError(null);
      void queryClient.invalidateQueries({ queryKey: ['collector-runs'] });
      void queryClient.invalidateQueries({ queryKey: ['sources'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      setInspectRunId(null);
    },
    onError: (error) =>
      setRetryError(getApiErrorMessage(error, 'Collection run could not be retried.')),
  });

  const runAllMutation = useMutation({
    mutationFn: async () => {
      setActionError(null);
      const enabledSources = sourcesQuery.data?.items.filter((s) => s.enabled) ?? [];
      if (enabledSources.length === 0) {
        throw new Error('No enabled job sources to run.');
      }
      await Promise.allSettled(enabledSources.map((s) => queueSourceRun(s.id)));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['collector-runs'] });
      void queryClient.invalidateQueries({ queryKey: ['sources'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (error) =>
      setActionError(getApiErrorMessage(error, 'Collection run could not be queued.')),
  });

  function updateParams(next: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(next)) {
      if (!value) {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    }
    router.replace(`${pathname}${params.toString() ? `?${params.toString()}` : ''}`);
  }

  const getDuration = (run: CollectorRunSummaryResponse) => {
    if (!run.startedAt || !run.finishedAt) return '—';
    const diffMs = new Date(run.finishedAt).getTime() - new Date(run.startedAt).getTime();
    const diffSec = Math.round(diffMs / 1000);
    if (diffSec < 0) return '0s';
    return `${diffSec}s`;
  };

  const columns = [
    {
      header: 'Run',
      key: 'runNumber',
      render: (run: CollectorRunSummaryResponse, index: number) => {
        const total = runsQuery.data?.items.length ?? 0;
        return <span style={{ fontWeight: 700, color: '#64748b' }}>#{total - index}</span>;
      },
    },
    {
      header: 'Source',
      key: 'source',
      render: (run: CollectorRunSummaryResponse) => (
        <span style={{ fontWeight: 700 }}>{run.source?.name ?? run.sourceId ?? 'Unknown source'}</span>
      ),
    },
    {
      header: 'Trigger',
      key: 'triggerType',
      render: (run: CollectorRunSummaryResponse) => <span>{formatEnum(run.triggerType)}</span>,
    },
    {
      header: 'Status',
      key: 'status',
      render: (run: CollectorRunSummaryResponse) => <StatusBadge status={run.status} />,
    },
    {
      header: 'Discovered',
      key: 'discovered',
      render: (run: CollectorRunSummaryResponse) => (
        <span>{run.statistics?.jobsDiscovered ?? 0}</span>
      ),
    },
    {
      header: 'Created',
      key: 'created',
      render: (run: CollectorRunSummaryResponse) => (
        <span>{run.statistics?.jobsCreated ?? 0}</span>
      ),
    },
    {
      header: 'Updated',
      key: 'updated',
      render: (run: CollectorRunSummaryResponse) => (
        <span>{run.statistics?.jobsUpdated ?? 0}</span>
      ),
    },
    {
      header: 'Failed',
      key: 'failed',
      render: (run: CollectorRunSummaryResponse) => {
        const fails = run.statistics?.analysisFailures ?? (run.status === 'FAILED' ? 1 : 0);
        return <span className={fails > 0 ? 'danger-text' : ''}>{fails}</span>;
      },
    },
    {
      header: 'Duration',
      key: 'duration',
      render: (run: CollectorRunSummaryResponse) => <span>{getDuration(run)}</span>,
    },
    {
      header: 'Started Time',
      key: 'started',
      render: (run: CollectorRunSummaryResponse) => (
        <span>{formatDateFull(run.startedAt ?? run.createdAt)}</span>
      ),
    },
    {
      header: 'Actions',
      key: 'actions',
      render: (run: CollectorRunSummaryResponse) => (
        <button
          className="secondary-button"
          type="button"
          onClick={() => setInspectRunId(run.id)}
          style={{ padding: '6px 12px', fontSize: '12px' }}
        >
          Details
        </button>
      ),
    },
  ];

  return (
    <AppShell>
      <PageContainer>
        <PageHeader
          title="Collection Runs"
          description="Monitor and manage job collection runs."
          action={
            <button
              className="primary-button"
              type="button"
              disabled={runAllMutation.isPending || isAnyRunActive}
              onClick={() => runAllMutation.mutate()}
            >
              {runAllMutation.isPending ? 'Queuing...' : 'Run Collection'}
            </button>
          }
        />

        {actionError && (
          <div className="inline-alert danger" role="alert" style={{ marginBottom: '20px' }}>
            {actionError}
          </div>
        )}

        {/* Filter bar card */}
        <Card>
          <div className="filter-panel" style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center' }}>
            <SelectFilter
              label="Source"
              param="sourceId"
              options={sourcesQuery.data?.items.map((s) => ({ label: s.name, value: s.id })) ?? []}
              updateParams={updateParams}
              searchParams={searchParams}
            />
            <SelectFilter
              label="Status"
              param="status"
              options={statuses.map((s) => ({ label: formatEnum(s), value: s }))}
              updateParams={updateParams}
              searchParams={searchParams}
            />
            <SelectFilter
              label="Trigger Type"
              param="triggerType"
              options={triggerTypes.map((t) => ({ label: formatEnum(t), value: t }))}
              updateParams={updateParams}
              searchParams={searchParams}
            />
            <button
              className="secondary-button"
              type="button"
              onClick={() => router.replace('/collection-runs')}
              style={{ marginTop: 'auto', height: '42px' }}
            >
              Clear Filters
            </button>
          </div>
        </Card>

        {/* Runs History list Card */}
        <Card>
          {runsQuery.isLoading && <LoadingSkeleton type="table" rows={8} />}
          {runsQuery.isError && (
            <div className="inline-alert danger" role="alert">
              Collection runs history could not be loaded. Please try again.
            </div>
          )}
          {!runsQuery.isLoading && !runsQuery.isError && (
            <DataTable
              columns={columns}
              data={runsQuery.data?.items ?? []}
              keyExtractor={(run) => run.id}
              emptyState={
                <div style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>
                  No collection runs have been triggered yet. Click "Run Collection" to begin.
                </div>
              }
            />
          )}
        </Card>

        {/* Run Inspect Details Drawer/Modal overlay */}
        {inspectRunId && (
          <div
            className="dialog-backdrop"
            role="presentation"
            onClick={() => setInspectRunId(null)}
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.6)',
              backdropFilter: 'blur(2px)',
              display: 'grid',
              placeItems: 'center',
              zIndex: 1000,
              padding: '16px',
            }}
          >
            <div
              className="dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="inspect-run-title"
              onClick={(e) => e.stopPropagation()}
              style={{
                width: 'min(90vw, 760px)',
                maxWidth: '100%',
                backgroundColor: '#ffffff',
                borderRadius: '16px',
                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                border: '1px solid #e2e8f0',
                display: 'flex',
                flexDirection: 'column',
                maxHeight: '90vh',
                overflow: 'hidden',
                padding: 0,
              }}
            >
              {/* Modal Header */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '20px 24px',
                  borderBottom: '1px solid #e2e8f0',
                }}
              >
                <h2 id="inspect-run-title" style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  Run Details
                </h2>
                <button
                  type="button"
                  onClick={() => setInspectRunId(null)}
                  aria-label="Close dialog"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#64748b',
                    cursor: 'pointer',
                    padding: '8px',
                    borderRadius: '50%',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'background-color 0.2s',
                  }}
                >
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              {/* Modal Body */}
              <div
                style={{
                  overflowY: 'auto',
                  flex: 1,
                }}
              >
                {detailQuery.isLoading && (
                  <div style={{ padding: '24px' }}>
                    <LoadingSkeleton type="table" rows={4} />
                  </div>
                )}

                {detailQuery.isError && (
                  <div style={{ padding: '24px' }}>
                    <div className="inline-alert danger" role="alert">
                      The requested collection run details could not be found or loaded.
                    </div>
                  </div>
                )}

                {!detailQuery.isLoading && !detailQuery.isError && detailQuery.data && (
                  <div
                    style={{
                      padding: '24px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '24px',
                    }}
                  >
                    {/* Summary Row */}
                    <div className="run-details-summary-grid">
                      <div>
                        <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>Source</span>
                        <span style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a', wordBreak: 'break-word', display: 'block' }}>
                          {detailQuery.data.source?.name ?? 'Unknown source'}
                        </span>
                      </div>

                      <div>
                        <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>Status</span>
                        <div style={{ display: 'inline-flex', alignItems: 'center' }}>
                          <StatusBadge status={detailQuery.data.status} />
                        </div>
                      </div>

                      <div>
                        <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>Trigger Type</span>
                        <span style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a', display: 'block' }}>
                          {formatEnum(detailQuery.data.triggerType)}
                        </span>
                      </div>

                      <div>
                        <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>Duration</span>
                        <span style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a', display: 'block' }}>
                          {getDuration(detailQuery.data)}
                        </span>
                      </div>

                      <div>
                        <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>Started</span>
                        <span style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a', display: 'block', lineHeight: 1.4 }}>
                          {formatDateLines(detailQuery.data.startedAt ?? detailQuery.data.createdAt)?.date}
                          <span style={{ display: 'block', color: '#64748b', fontSize: '12px', fontWeight: 500 }}>
                            {formatDateLines(detailQuery.data.startedAt ?? detailQuery.data.createdAt)?.time}
                          </span>
                        </span>
                      </div>

                      <div>
                        <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>Finished</span>
                        <span style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a', display: 'block', lineHeight: 1.4 }}>
                          {detailQuery.data.finishedAt ? (
                            <>
                              {formatDateLines(detailQuery.data.finishedAt)?.date}
                              <span style={{ display: 'block', color: '#64748b', fontSize: '12px', fontWeight: 500 }}>
                                {formatDateLines(detailQuery.data.finishedAt)?.time}
                              </span>
                            </>
                          ) : (
                            'Not finished'
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Statistics Grid */}
                    {detailQuery.data.statistics && (
                      <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '20px' }}>
                        <h3 style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', margin: '0 0 12px 0' }}>Statistics</h3>
                        <div className="run-details-stats-grid">
                          <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', textAlign: 'center', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 750, textTransform: 'uppercase' }}>Discovered</div>
                            <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>{detailQuery.data.statistics.jobsDiscovered}</div>
                          </div>
                          <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', textAlign: 'center', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 750, textTransform: 'uppercase' }}>Created</div>
                            <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>{detailQuery.data.statistics.jobsCreated}</div>
                          </div>
                          <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', textAlign: 'center', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 750, textTransform: 'uppercase' }}>Updated</div>
                            <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>{detailQuery.data.statistics.jobsUpdated}</div>
                          </div>
                          <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', textAlign: 'center', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 750, textTransform: 'uppercase' }}>Skipped</div>
                            <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>{detailQuery.data.statistics.jobsSkipped}</div>
                          </div>
                          <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', textAlign: 'center', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 750, textTransform: 'uppercase' }}>Failures</div>
                            <div style={{ fontSize: '20px', fontWeight: 800, color: detailQuery.data.statistics.analysisFailures > 0 ? '#ef4444' : '#0f172a' }}>
                              {detailQuery.data.statistics.analysisFailures}
                            </div>
                          </div>
                          <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', textAlign: 'center', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 750, textTransform: 'uppercase' }}>Duplicates</div>
                            <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>{detailQuery.data.statistics.duplicatesDetected}</div>
                          </div>
                        </div>
                      </div>
                    )}

                    {retryError && (
                      <div className="inline-alert danger" role="alert">
                        {retryError}
                      </div>
                    )}

                    {/* Errors Section */}
                    {detailQuery.data.errors && detailQuery.data.errors.length > 0 && (
                      <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '20px' }}>
                        <h3 style={{ fontSize: '14px', fontWeight: 800, color: '#ef4444', marginBottom: '12px' }}>
                          Errors ({detailQuery.data.errors.length})
                        </h3>
                        <div style={{ maxHeight: '240px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          {detailQuery.data.errors.map((error: any) => (
                            <div key={error.id} style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '12px', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                <strong style={{ color: '#b91c1c', fontSize: '13.5px' }}>
                                  {formatEnum(error.stage)}: {error.errorCode}
                                </strong>
                                <span className={`status-badge status-${error.retryable ? 'warning' : 'neutral'}`} style={{ fontSize: '10px', padding: '2px 6px', textTransform: 'uppercase' }}>
                                  {error.retryable ? 'Retryable' : 'Non-Retryable'}
                                </span>
                              </div>
                              <p style={{ margin: 0, color: '#7f1d1d', fontSize: '13px', lineHeight: 1.4 }}>{error.message}</p>
                              {error.sourceUrl && (
                                <a
                                  href={error.sourceUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  style={{
                                    fontSize: '12px',
                                    color: '#2563eb',
                                    textDecoration: 'underline',
                                    wordBreak: 'break-all',
                                    marginTop: '4px',
                                  }}
                                >
                                  Source URL: {error.sourceUrl}
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="run-details-footer">
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => setInspectRunId(null)}
                >
                  Close
                </button>
                {detailQuery.data &&
                  (detailQuery.data.status === 'FAILED' || detailQuery.data.status === 'PARTIAL') &&
                  (() => {
                    const retryBlockReason = getRetryBlockReason(
                      detailQuery.data,
                      sourcesQuery.data?.items,
                    );
                    return (
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'flex-end',
                          gap: '6px',
                        }}
                      >
                        {retryBlockReason && (
                          <span style={{ color: '#b45309', fontSize: '12px', fontWeight: 700 }}>
                            {retryBlockReason}
                          </span>
                        )}
                        <button
                          className="primary-button"
                          type="button"
                          disabled={retryMutation.isPending || Boolean(retryBlockReason)}
                          onClick={() => {
                            setRetryError(null);
                            retryMutation.mutate(detailQuery.data.id);
                          }}
                        >
                          {retryMutation.isPending ? 'Retrying...' : 'Retry Run'}
                        </button>
                      </div>
                    );
                  })()}
              </div>
            </div>
          </div>
        )}
      </PageContainer>
    </AppShell>
  );
}

function SelectFilter({
  label,
  param,
  options,
  updateParams,
  searchParams,
}: {
  label: string;
  param: string;
  options: Array<{ label: string; value: string }>;
  updateParams: (next: Record<string, string | null>) => void;
  searchParams: URLSearchParams;
}) {
  return (
    <label className="field" style={{ display: 'inline-flex', flexDirection: 'column', gap: '4px' }}>
      <span style={{ fontSize: '12px', color: '#475569', fontWeight: 700 }}>{label}</span>
      <select
        value={searchParams.get(param) ?? ''}
        onChange={(event) => updateParams({ [param]: event.target.value || null, page: null })}
        style={{ height: '42px', padding: '8px 12px' }}
      >
        <option value="">Any</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function isRunActive(status?: string | null): boolean {
  return status === 'PENDING' || status === 'RUNNING';
}

function hasActiveRuns(runs: CollectorRunSummaryResponse[]): boolean {
  return runs.some((run) => isRunActive(run.status));
}

function getRetryBlockReason(
  run: CollectorRunDetailResponse,
  sources?: JobSourceResponse[],
): string | null {
  const source = sources?.find((item) => item.id === run.source.id);
  if (!source) {
    return null;
  }
  if (!source.enabled) {
    return 'Source is disabled.';
  }
  if (source.activeRun && source.activeRun.id !== run.id) {
    return 'Source already has an active run.';
  }
  return null;
}

function formatDateFull(value: string): string {
  try {
    return new Intl.DateTimeFormat('en', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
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

function formatDateLines(value?: string | null): { date: string; time: string } | null {
  if (!value) return null;
  try {
    const d = new Date(value);
    const dateStr = new Intl.DateTimeFormat('en', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(d);
    const timeStr = new Intl.DateTimeFormat('en', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(d);
    return { date: dateStr, time: timeStr };
  } catch {
    return { date: value, time: '' };
  }
}
