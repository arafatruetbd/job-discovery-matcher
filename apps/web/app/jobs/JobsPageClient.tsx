'use client';

import type { JobListItemResponse } from '@job-matcher/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  fetchDashboardSummary,
  fetchJobs,
  getApiErrorMessage,
  hideJob,
  saveJob,
  unhideJob,
  unsaveJob,
} from '../../lib/jobs-api';
import { AppShell } from '../../components/AppShell';
import { PageContainer } from '../../components/PageContainer';
import { PageHeader } from '../../components/PageHeader';
import { Card } from '../../components/Card';
import { MatchBadge } from '../../components/MatchBadge';
import { DataTable } from '../../components/DataTable';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import { EmptyState } from '../../components/EmptyState';

const tabs: Array<{ label: string; params: Record<string, string> }> = [
  { label: 'All', params: {} },
  { label: 'Strong Matches', params: { recommendation: 'STRONG_MATCH' } },
  { label: 'Saved', params: { saved: 'true' } },
  { label: 'Hidden', params: { hidden: 'true' } },
  { label: 'Not Analyzed', params: { analysisStatus: 'PENDING,FAILED' } },
];

const employmentTypes = [
  'WORKING_STUDENT',
  'FULL_TIME',
  'PART_TIME',
  'INTERNSHIP',
  'CONTRACT',
  'TEMPORARY',
  'UNKNOWN',
];
const workplaceTypes = ['REMOTE', 'HYBRID', 'ONSITE', 'UNKNOWN'];
const recommendations = ['STRONG_MATCH', 'GOOD_MATCH', 'PARTIAL_MATCH', 'LOW_MATCH'];
const germanRequirements = ['NOT_MENTIONED', 'OPTIONAL', 'PREFERRED', 'REQUIRED'];
const sortOptions = [
  'BEST_MATCH',
  'NEWEST_PUBLISHED',
  'NEWEST_COLLECTED',
  'LANGUAGE_COMPATIBILITY',
  'COMPANY_ASC',
  'TITLE_ASC',
];

export function JobsPageClient() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const currentSearch = searchParams.toString();

  const [searchText, setSearchText] = useState(searchParams.get('q') ?? '');
  const [showFilters, setShowFilters] = useState(false);
  const [activeDropdownJobId, setActiveDropdownJobId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    setSearchText(searchParams.get('q') ?? '');
  }, [searchParams]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      updateParams({ q: searchText || null, page: null });
    }, 350);
    return () => window.clearTimeout(handle);
  }, [searchText]);

  useEffect(() => {
    if (!activeDropdownJobId) return;
    const handler = () => setActiveDropdownJobId(null);
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, [activeDropdownJobId]);

  const jobsQuery = useQuery({
    queryKey: ['jobs', currentSearch],
    queryFn: () => fetchJobs(currentSearch),
  });

  const summaryQuery = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: fetchDashboardSummary,
  });

  const saveMutation = useMutation({
    mutationFn: async (job: JobListItemResponse) => {
      setActionError(null);
      if (job.saved) {
        await unsaveJob(job.id);
      } else {
        await saveJob(job.id);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (error) => setActionError(getApiErrorMessage(error, 'Job save state could not be updated.')),
  });

  const hideMutation = useMutation({
    mutationFn: async (job: JobListItemResponse) => {
      setActionError(null);
      if (job.hidden) {
        await unhideJob(job.id);
      } else {
        await hideJob(job.id);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (error) => setActionError(getApiErrorMessage(error, 'Job hidden state could not be updated.')),
  });

  const activeFilterCount = useMemo(() => {
    const ignored = new Set(['page', 'pageSize', 'recommendation', 'saved', 'hidden', 'analysisStatus']);
    return Array.from(searchParams.keys()).filter((key) => !ignored.has(key)).length;
  }, [searchParams]);

  function updateParams(next: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(next)) {
      if (value === null || value === '') {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    }
    router.replace(`${pathname}${params.toString() ? `?${params.toString()}` : ''}`);
  }

  function tabHref(params: Record<string, string>) {
    const next = new URLSearchParams();
    const q = searchParams.get('q');
    const pageSize = searchParams.get('pageSize');
    if (q) next.set('q', q);
    if (pageSize) next.set('pageSize', pageSize);

    for (const [key, value] of Object.entries(params)) {
      next.set(key, value);
    }
    return `/jobs${next.toString() ? `?${next.toString()}` : ''}`;
  }

  const currentPage = jobsQuery.data?.pagination.page ?? 1;
  const totalPages = jobsQuery.data?.pagination.totalPages ?? 1;
  const pageSize = searchParams.get('pageSize') ?? '20';
  const totalItems = jobsQuery.data?.pagination.totalItems ?? 0;

  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * Number(pageSize) + 1;
  const endItem = Math.min(currentPage * Number(pageSize), totalItems);

  const pageNumbers = useMemo(() => {
    const range = [];
    const start = Math.max(1, currentPage - 2);
    const end = Math.min(totalPages, start + 4);
    const adjustedStart = Math.max(1, end - 4);
    for (let i = adjustedStart; i <= end; i++) {
      range.push(i);
    }
    return range;
  }, [currentPage, totalPages]);

  // German Requirement Formatting Helper for badges
  const getGermanBadge = (analysis: JobListItemResponse['analysis']) => {
    if (!analysis) return { text: 'Not Mentioned', tone: 'neutral' };
    const req = analysis.germanRequirement;
    const level = analysis.germanLevel;

    if (req === 'REQUIRED') {
      return {
        text: `Required${level ? ` ${level}` : ''}`,
        tone: 'danger',
      };
    }
    if (req === 'PREFERRED') {
      return {
        text: `Preferred${level ? ` ${level}` : ''}`,
        tone: 'warning',
      };
    }
    if (req === 'OPTIONAL') {
      return {
        text: 'Not Required',
        tone: 'success',
      };
    }
    return {
      text: 'Not Required',
      tone: 'success',
    };
  };

  const columns = [
    {
      header: 'Job Title / Company',
      key: 'title',
      render: (job: JobListItemResponse) => {
        const detailHref = `/jobs/${job.id}${currentSearch ? `?returnTo=${encodeURIComponent('/jobs?' + currentSearch)}` : ''}`;
        const matchedSkills = job.match?.matchedSkills || [];
        return (
          <div className="job-title-company">
            <Link className="title" href={detailHref}>
              {job.title}
            </Link>
            <span className="company">{job.company.name}</span>
            {matchedSkills.length > 0 && (
              <div className="matched-skills-tags">
                {matchedSkills.slice(0, 3).map((skill) => (
                  <span key={skill} className="skill-tag">
                    {skill}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      },
    },
    {
      header: 'Match',
      key: 'match',
      render: (job: JobListItemResponse) => (
        <MatchBadge match={job.match} analysis={job.analysis} />
      ),
    },
    {
      header: 'German',
      key: 'german',
      render: (job: JobListItemResponse) => {
        const badge = getGermanBadge(job.analysis);
        return <span className={`status-badge status-${badge.tone}`}>{badge.text}</span>;
      },
    },
    {
      header: 'Location',
      key: 'location',
      render: (job: JobListItemResponse) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span>{job.location ?? 'Remote'}</span>
          <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>
            {formatEnum(job.workplaceType)}
          </span>
        </div>
      ),
    },
    {
      header: 'Type',
      key: 'type',
      render: (job: JobListItemResponse) => <span>{formatEnum(job.employmentType)}</span>,
    },
    {
      header: 'Added',
      key: 'added',
      render: (job: JobListItemResponse) => (
        <span>{formatDateFull(job.publishedAt ?? job.lastCollectedAt)}</span>
      ),
    },
    {
      header: '',
      key: 'actions',
      render: (job: JobListItemResponse) => (
        <div className="job-row-action-wrapper">
          <button
            className="job-row-action-btn"
            type="button"
            aria-label="Toggle actions menu"
            onClick={(e) => {
              e.stopPropagation();
              setActiveDropdownJobId((prev) => (prev === job.id ? null : job.id));
            }}
          >
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="5" r="1" />
              <circle cx="12" cy="12" r="1" />
              <circle cx="12" cy="19" r="1" />
            </svg>
          </button>

          {activeDropdownJobId === job.id && (
            <div className="job-row-dropdown-menu">
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={() => saveMutation.mutate(job)}
              >
                {job.saved ? 'Remove Saved' : 'Save Job'}
              </button>
              <button
                type="button"
                disabled={hideMutation.isPending}
                onClick={() => hideMutation.mutate(job)}
              >
                {job.hidden ? 'Unhide Job' : 'Hide Job'}
              </button>
            </div>
          )}
        </div>
      ),
    },
  ];

  return (
    <AppShell>
      <PageContainer>
        <PageHeader
          title="Jobs"
          description="Browse and review collected jobs matched against your profile."
        />

        {/* Toolbar: Search, Filters button, and sorting */}
        <Card>
          <div className="jobs-toolbar-row" style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center', justifyContent: 'space-between' }}>
            <div className="jobs-search-wrapper" style={{ flexGrow: 1, maxWidth: '500px' }}>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                value={searchText}
                placeholder="Search jobs by title, company, or skill..."
                onChange={(event) => setSearchText(event.target.value)}
              />
            </div>

            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              <SelectFilter
                label="Sort By"
                param="sort"
                options={sortOptions}
                updateParams={updateParams}
                searchParams={searchParams}
              />

              <button
                className="jobs-filters-toggle-btn"
                type="button"
                onClick={() => setShowFilters((prev) => !prev)}
                style={{ height: '42px', marginTop: 'auto' }}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                </svg>
                <span>Filters</span>
                {activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
              </button>
            </div>
          </div>

          {/* Collapsible Filters inside the Toolbar Card */}
          {showFilters && (
            <div className="jobs-filters-panel" style={{ borderTop: '1px solid #e2e8f0', paddingTop: '16px', marginTop: '8px' }}>
              <div className="jobs-filter-grid">
                <label className="field">
                  <span>Min score</span>
                  <input
                    value={searchParams.get('minScore') ?? ''}
                    type="number"
                    min={0}
                    max={100}
                    onChange={(event) =>
                      updateParams({ minScore: event.target.value || null, page: null })
                    }
                  />
                </label>
                <label className="field">
                  <span>Max score</span>
                  <input
                    value={searchParams.get('maxScore') ?? ''}
                    type="number"
                    min={0}
                    max={100}
                    onChange={(event) =>
                      updateParams({ maxScore: event.target.value || null, page: null })
                    }
                  />
                </label>
                <SelectFilter
                  label="Recommendation"
                  param="recommendation"
                  options={recommendations}
                  updateParams={updateParams}
                  searchParams={searchParams}
                />
                <SelectFilter
                  label="Employment Type"
                  param="employmentType"
                  options={employmentTypes}
                  updateParams={updateParams}
                  searchParams={searchParams}
                />
                <SelectFilter
                  label="Workplace Type"
                  param="workplaceType"
                  options={workplaceTypes}
                  updateParams={updateParams}
                  searchParams={searchParams}
                />
                <SelectFilter
                  label="German Requirement"
                  param="germanRequirement"
                  options={germanRequirements}
                  updateParams={updateParams}
                  searchParams={searchParams}
                />
                <label className="field">
                  <span>Location</span>
                  <input
                    value={searchParams.get('location') ?? ''}
                    placeholder="e.g. Berlin"
                    onChange={(event) =>
                      updateParams({ location: event.target.value || null, page: null })
                    }
                  />
                </label>
                <div className="field">
                  <span>Published from</span>
                  <input
                    value={searchParams.get('publishedFrom') ?? ''}
                    type="date"
                    onChange={(event) =>
                      updateParams({ publishedFrom: event.target.value || null, page: null })
                    }
                  />
                </div>
                <div className="field">
                  <span>Published to</span>
                  <input
                    value={searchParams.get('publishedTo') ?? ''}
                    type="date"
                    onChange={(event) =>
                      updateParams({ publishedTo: event.target.value || null, page: null })
                    }
                  />
                </div>
              </div>
              <div className="filter-actions" style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px' }}>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => router.replace('/jobs')}
                >
                  Clear All Filters
                </button>
              </div>
            </div>
          )}
        </Card>

        {/* Jobs List Panel */}
        <Card>
          {actionError && (
            <div className="inline-alert danger" role="alert" style={{ marginBottom: '16px' }}>
              {actionError}
            </div>
          )}

          {/* Tab Selection Row */}
          <nav className="jobs-tabs" style={{ margin: '-24px -24px 20px -24px', borderRadius: '12px 12px 0 0' }} aria-label="Job categories">
            {tabs.map((tab) => {
              const active = isTabActive(searchParams, tab.params);
              const count = getTabCount(tab.label, summaryQuery.data?.counts);
              return (
                <Link
                  className={active ? 'active' : ''}
                  href={tabHref(tab.params)}
                  key={tab.label}
                >
                  {tab.label}
                  {count !== null ? ` (${count})` : ''}
                </Link>
              );
            })}
          </nav>

          {jobsQuery.isLoading && <LoadingSkeleton type="table" rows={6} />}
          {jobsQuery.isError && (
            <div className="inline-alert danger" role="alert">
              Jobs could not be loaded. Please try again.
            </div>
          )}
          {!jobsQuery.isLoading && !jobsQuery.isError && (
            <>
              <DataTable
                columns={columns}
                data={jobsQuery.data?.items ?? []}
                keyExtractor={(job) => job.id}
                emptyState={
                  <EmptyState
                    title="No jobs found"
                    description="No jobs match the current search or filters. Try adjusting your filters or clearing search text."
                    action={
                      activeFilterCount > 0 || searchText ? (
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() => {
                            setSearchText('');
                            router.replace('/jobs');
                          }}
                        >
                          Clear all filters
                        </button>
                      ) : undefined
                    }
                  />
                }
              />

              {/* Pagination footer */}
              {jobsQuery.data && jobsQuery.data.items.length > 0 && (
                <div className="jobs-pagination-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: '16px', marginTop: '16px' }}>
                  <span className="jobs-pagination-info" style={{ fontSize: '13px', color: '#64748b', fontWeight: 600 }}>
                    Showing {startItem} to {endItem} of {totalItems} jobs
                  </span>

                  <div className="jobs-pagination-nav" style={{ display: 'flex', gap: '6px' }}>
                    <button
                      className="jobs-pagination-btn"
                      type="button"
                      disabled={currentPage <= 1}
                      onClick={() => updateParams({ page: String(currentPage - 1) })}
                      aria-label="Previous page"
                    >
                      &lt;
                    </button>
                    {pageNumbers.map((num) => (
                      <button
                        key={num}
                        className={`jobs-pagination-btn ${num === currentPage ? 'active' : ''}`}
                        type="button"
                        onClick={() => updateParams({ page: String(num) })}
                      >
                        {num}
                      </button>
                    ))}
                    <button
                      className="jobs-pagination-btn"
                      type="button"
                      disabled={currentPage >= totalPages}
                      onClick={() => updateParams({ page: String(currentPage + 1) })}
                      aria-label="Next page"
                    >
                      &gt;
                    </button>
                  </div>

                  <select
                    className="jobs-page-size-select"
                    value={pageSize}
                    onChange={(e) => updateParams({ pageSize: e.target.value, page: null })}
                    aria-label="Jobs per page"
                    style={{ width: 'auto', padding: '6px 12px' }}
                  >
                    <option value="10">10 / page</option>
                    <option value="20">20 / page</option>
                    <option value="50">50 / page</option>
                    <option value="100">100 / page</option>
                  </select>
                </div>
              )}
            </>
          )}
        </Card>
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
  options: string[];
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
        {options.map((option) => (
          <option key={option} value={option}>
            {formatEnum(option)}
          </option>
        ))}
      </select>
    </label>
  );
}

function isTabActive(searchParams: URLSearchParams, params: Record<string, string>) {
  if (Object.keys(params).length === 0) {
    return !tabs.some((tab) =>
      Object.entries(tab.params).some(([key, value]) => searchParams.get(key) === value),
    );
  }
  return Object.entries(params).every(([key, value]) => searchParams.get(key) === value);
}

function getTabCount(label: string, counts?: any): number | null {
  if (!counts) return null;
  if (label === 'All') return counts.activeJobs;
  if (label === 'Strong Matches') return counts.strongMatches;
  if (label === 'Saved') return counts.savedJobs;
  if (label === 'Hidden') return counts.hiddenJobs;
  if (label === 'Not Analyzed') return counts.notAnalyzedJobs;
  return null;
}

function formatDateFull(value: string): string {
  try {
    return new Intl.DateTimeFormat('en', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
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
