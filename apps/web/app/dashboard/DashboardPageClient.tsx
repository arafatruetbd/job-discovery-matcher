'use client';

import type { JobListItemResponse, JobSourceType } from '@job-matcher/shared';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useMemo } from 'react';
import {
  fetchDashboardSummary,
  fetchJobs,
  fetchSources,
} from '../../lib/jobs-api';
import { AppShell } from '../../components/AppShell';
import { PageContainer } from '../../components/PageContainer';
import { PageHeader } from '../../components/PageHeader';
import { Card } from '../../components/Card';
import { StatCard } from '../../components/StatCard';
import { StatusBadge } from '../../components/StatusBadge';
import { MatchBadge } from '../../components/MatchBadge';
import { DataTable } from '../../components/DataTable';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';

interface SkillFrequency {
  name: string;
  count: number;
}

export function DashboardPageClient() {
  const summaryQuery = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: fetchDashboardSummary,
  });

  const goodMatchesQuery = useQuery({
    queryKey: ['jobs', 'count-good'],
    queryFn: () => fetchJobs('recommendation=GOOD_MATCH&pageSize=1'),
  });

  const partialMatchesQuery = useQuery({
    queryKey: ['jobs', 'count-partial'],
    queryFn: () => fetchJobs('recommendation=PARTIAL_MATCH&pageSize=1'),
  });

  const lowMatchesQuery = useQuery({
    queryKey: ['jobs', 'count-low'],
    queryFn: () => fetchJobs('recommendation=LOW_MATCH&pageSize=1'),
  });

  const allJobsQuery = useQuery({
    queryKey: ['jobs', 'dashboard-all-sources-and-skills'],
    queryFn: () => fetchJobs('pageSize=100'),
  });

  const sourcesQuery = useQuery({
    queryKey: ['sources'],
    queryFn: fetchSources,
  });

  const isLoading =
    summaryQuery.isLoading ||
    goodMatchesQuery.isLoading ||
    partialMatchesQuery.isLoading ||
    lowMatchesQuery.isLoading ||
    allJobsQuery.isLoading ||
    sourcesQuery.isLoading;

  const isError =
    summaryQuery.isError ||
    goodMatchesQuery.isError ||
    partialMatchesQuery.isError ||
    lowMatchesQuery.isError ||
    allJobsQuery.isError ||
    sourcesQuery.isError;

  const topMatches = useMemo(() => {
    const items = allJobsQuery.data?.items ?? [];
    return items
      .filter((job) => !job.hidden && job.match && job.match.overallScore !== null)
      .sort((a, b) => (b.match?.overallScore ?? 0) - (a.match?.overallScore ?? 0))
      .slice(0, 5);
  }, [allJobsQuery.data]);

  if (isLoading) {
    return (
      <AppShell>
        <PageContainer>
          <PageHeader
            title="Dashboard"
            description="Overview of your job discovery and matching performance."
          />
          <LoadingSkeleton type="dashboard" />
        </PageContainer>
      </AppShell>
    );
  }

  if (isError) {
    return (
      <AppShell>
        <PageContainer>
          <PageHeader
            title="Dashboard"
            description="Overview of your job discovery and matching performance."
          />
          <div className="inline-alert danger" role="alert">
            Dashboard summary and job counts could not be loaded. Please try again.
          </div>
        </PageContainer>
      </AppShell>
    );
  }

  const activeCount = summaryQuery.data?.counts.activeJobs ?? 0;
  const strongCount = summaryQuery.data?.counts.strongMatches ?? 0;
  const goodCount = goodMatchesQuery.data?.pagination.totalItems ?? 0;
  const partialCount = partialMatchesQuery.data?.pagination.totalItems ?? 0;
  const lowCount = lowMatchesQuery.data?.pagination.totalItems ?? 0;
  const notAnalyzedCount = summaryQuery.data?.counts.notAnalyzedJobs ?? 0;

  // Build source mapping
  const sourceIdToType = new Map<string, JobSourceType>();
  sourcesQuery.data?.items.forEach((src) => {
    sourceIdToType.set(src.id, src.type);
  });

  const jobs = allJobsQuery.data?.items ?? [];

  // Group jobs by source type
  let greenhouseCount = 0;
  let leverCount = 0;
  let personioCount = 0;

  jobs.forEach((job) => {
    const srcType = getJobSourceType(job, sourceIdToType);
    if (srcType === 'GREENHOUSE') greenhouseCount++;
    else if (srcType === 'LEVER') leverCount++;
    else if (srcType === 'PERSONIO') personioCount++;
  });

  const totalSourceCount = greenhouseCount + leverCount + personioCount;
  let ghPct = 0;
  let lvPct = 0;
  let psPct = 0;

  if (totalSourceCount > 0) {
    ghPct = Math.round((greenhouseCount / totalSourceCount) * 100);
    lvPct = Math.round((leverCount / totalSourceCount) * 100);
    psPct = Math.round((personioCount / totalSourceCount) * 100);

    const diff = 100 - (ghPct + lvPct + psPct);
    if (diff !== 0) {
      if (ghPct >= lvPct && ghPct >= psPct) {
        ghPct += diff;
      } else if (lvPct >= ghPct && lvPct >= psPct) {
        lvPct += diff;
      } else {
        psPct += diff;
      }
    }
  }

  const ghEnd = ghPct;
  const lvEnd = ghEnd + lvPct;

  const conicGradient =
    totalSourceCount > 0
      ? `conic-gradient(#2563eb 0% ${ghEnd}%, #16a34a ${ghEnd}% ${lvEnd}%, #1e293b ${lvEnd}% 100%)`
      : 'conic-gradient(#cbd5e1 0% 100%)';

  const topSkills = getTopSkills(jobs);
  const latestRun = summaryQuery.data?.latestCollectionRun;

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
        text: 'Not Required', // Optional maps to Not Required per mockup styling
        tone: 'success',
      };
    }
    return {
      text: 'Not Required',
      tone: 'success',
    };
  };

  const matchesColumns = [
    {
      header: 'Job Title / Company',
      key: 'title',
      render: (job: JobListItemResponse) => (
        <div className="job-title-company">
          <Link className="title" href={`/jobs/${job.id}`}>
            {job.title}
          </Link>
          <span className="company">{job.company.name}</span>
        </div>
      ),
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
      render: (job: JobListItemResponse) => <span>{job.location ?? 'Remote'}</span>,
    },
    {
      header: 'Type',
      key: 'type',
      render: (job: JobListItemResponse) => (
        <span>
          {formatEnum(job.employmentType)} ({formatEnum(job.workplaceType)})
        </span>
      ),
    },
    {
      header: 'Added',
      key: 'added',
      render: (job: JobListItemResponse) => (
        <span>{formatDate(job.publishedAt || job.lastCollectedAt)}</span>
      ),
    },
    {
      header: '',
      key: 'actions',
      render: (job: JobListItemResponse) => (
        <Link
          href={`/jobs/${job.id}`}
          style={{ display: 'inline-flex', color: '#64748b', transition: 'color 0.15s' }}
          aria-label={`View details for ${job.title}`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ width: '20px', height: '20px' }}
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </Link>
      ),
    },
  ];

  return (
    <AppShell>
      <PageContainer>
        {summaryQuery.data && !summaryQuery.data.profileConfigured ? (
          <div className="inline-alert info" role="alert">
            Create your candidate profile to calculate ranked matches.{' '}
            <Link href="/profile">Open profile</Link>
          </div>
        ) : null}

        <PageHeader
          title="Dashboard"
          description="Overview of your job discovery and matching performance."
        />

        {/* Row of 6 Summary Stat Cards */}
        <div className="dashboard-stat-row">
          <StatCard
            label="Total Jobs"
            value={activeCount}
            percentage="100%"
            pctType="neutral"
            href="/jobs"
          />
          <StatCard
            label="Strong Matches"
            value={strongCount}
            percentage={`${activeCount > 0 ? Math.round((strongCount / activeCount) * 100) : 0}%`}
            pctType="strong"
            href="/jobs?recommendation=STRONG_MATCH"
          />
          <StatCard
            label="Good Matches"
            value={goodCount}
            percentage={`${activeCount > 0 ? Math.round((goodCount / activeCount) * 100) : 0}%`}
            pctType="good"
            href="/jobs?recommendation=GOOD_MATCH"
          />
          <StatCard
            label="Partial Matches"
            value={partialCount}
            percentage={`${activeCount > 0 ? Math.round((partialCount / activeCount) * 100) : 0}%`}
            pctType="partial"
            href="/jobs?recommendation=PARTIAL_MATCH"
          />
          <StatCard
            label="Low Matches"
            value={lowCount}
            percentage={`${activeCount > 0 ? Math.round((lowCount / activeCount) * 100) : 0}%`}
            pctType="low"
            href="/jobs?recommendation=LOW_MATCH"
          />
          <StatCard
            label="Not Analyzed"
            value={notAnalyzedCount}
            percentage={`${activeCount > 0 ? Math.round((notAnalyzedCount / activeCount) * 100) : 0}%`}
            pctType="neutral"
            href="/jobs?analysisStatus=PENDING,FAILED"
          />
        </div>

        {/* 3 Side-by-Side Bottom Panels */}
        <div className="dashboard-panels-row">
          {/* Recent Collection */}
          <Card
            title="Recent Collection"
            headerAction={
              latestRun ? (
                <StatusBadge status={latestRun.status} />
              ) : null
            }
          >
            <div className="recent-collection-content">
              {latestRun ? (
                <>
                  <div className="recent-collection-time">
                    <span>
                      {latestRun.finishedAt
                        ? formatDateFull(latestRun.finishedAt)
                        : 'In progress'}
                    </span>
                  </div>
                  <p className="recent-collection-summary">
                    Collected {latestRun.jobsCreated + latestRun.jobsUpdated} jobs from{' '}
                    {latestRun.sourceName} ({latestRun.jobsCreated} created,{' '}
                    {latestRun.jobsUpdated} updated).
                  </p>
                </>
              ) : (
                <p className="recent-collection-summary">No runs recorded yet.</p>
              )}
            </div>
            <Link className="dashboard-panel-link" href="/collection-runs">
              View all runs <span aria-hidden="true">→</span>
            </Link>
          </Card>

          {/* Jobs by Source */}
          <Card title="Jobs by Source">
            <div className="donut-chart-wrapper">
              <div className="donut-chart" style={{ background: conicGradient }} />
              <div className="donut-legend">
                <div className="donut-legend-item">
                  <span className="legend-color greenhouse" />
                  <span className="legend-label">Greenhouse</span>
                  <span className="legend-val">
                    {greenhouseCount} ({ghPct}%)
                  </span>
                </div>
                <div className="donut-legend-item">
                  <span className="legend-color lever" />
                  <span className="legend-label">Lever</span>
                  <span className="legend-val">
                    {leverCount} ({lvPct}%)
                  </span>
                </div>
                <div className="donut-legend-item">
                  <span className="legend-color personio" />
                  <span className="legend-label">Personio</span>
                  <span className="legend-val">
                    {personioCount} ({psPct}%)
                  </span>
                </div>
              </div>
            </div>
            <Link className="dashboard-panel-link" href="/sources">
              Configure sources <span aria-hidden="true">→</span>
            </Link>
          </Card>

          {/* Top Skills */}
          <Card title="Top Skills in Collected Jobs">
            <div className="skills-progress-list">
              {summaryQuery.data && !summaryQuery.data.profileConfigured ? (
                <p className="recent-collection-summary">
                  Configure candidate profile to aggregate skills.
                </p>
              ) : topSkills.length > 0 ? (
                topSkills.map((skill) => {
                  const maxVal = topSkills[0]?.count || 1;
                  const widthPct = Math.round((skill.count / maxVal) * 100);
                  return (
                    <div key={skill.name} className="skills-progress-row">
                      <span className="skills-progress-label" title={skill.name}>
                        {skill.name}
                      </span>
                      <div className="skills-progress-bar-wrapper">
                        <div
                          className="skills-progress-bar-fill"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                      <span className="skills-progress-val">{skill.count}</span>
                    </div>
                  );
                })
              ) : (
                <p className="recent-collection-summary">No skills collected yet.</p>
              )}
            </div>
            <Link className="dashboard-panel-link" href="/profile">
              View all skills <span aria-hidden="true">→</span>
            </Link>
          </Card>
        </div>

        {/* Top Matches Section */}
        <Card title="Top Matches" subtitle="Recommended jobs matching your profile rank.">
          <DataTable
            columns={matchesColumns}
            data={topMatches}
            keyExtractor={(job) => job.id}
            emptyState={
              <p style={{ color: '#64748b', textAlign: 'center', padding: '24px 0' }}>
                No active matches found. Configure your profile and source settings to see matches.
              </p>
            }
          />
          <div style={{ marginTop: '8px' }}>
            <Link className="dashboard-panel-link" href="/jobs">
              View all jobs <span aria-hidden="true">→</span>
            </Link>
          </div>
        </Card>
      </PageContainer>
    </AppShell>
  );
}

function getJobSourceType(job: JobListItemResponse, sourceIdToType: Map<string, string>): string {
  if (job.preferredSource?.sourceId) {
    const type = sourceIdToType.get(job.preferredSource.sourceId);
    if (type) return type;
  }
  const url = (job.preferredSource?.originalUrl || '').toLowerCase();
  const name = (job.preferredSource?.sourceName || '').toLowerCase();
  if (url.includes('greenhouse') || name.includes('greenhouse')) return 'GREENHOUSE';
  if (url.includes('lever') || name.includes('lever')) return 'LEVER';
  if (url.includes('personio') || name.includes('personio')) return 'PERSONIO';
  return 'OTHER';
}

function getTopSkills(jobs: JobListItemResponse[]): SkillFrequency[] {
  const counts: Record<string, number> = {};
  jobs.forEach((job) => {
    const skills = job.match?.matchedSkills || [];
    skills.forEach((skill) => {
      counts[skill] = (counts[skill] || 0) + 1;
    });
  });

  return Object.entries(counts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 5);
}

function formatDateFull(value: string): string {
  try {
    return new Intl.DateTimeFormat('en', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(value));
  } catch {
    return value;
  }
}

function formatDate(value: string): string {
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
