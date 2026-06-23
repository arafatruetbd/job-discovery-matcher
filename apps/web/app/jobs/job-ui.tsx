'use client';

import type { JobListItemResponse } from '@job-matcher/shared';
import Link from 'next/link';

export function JobCard({
  job,
  returnTo,
  onSaveToggle,
  onHideToggle,
  busy,
}: {
  job: JobListItemResponse;
  returnTo?: string;
  onSaveToggle: (job: JobListItemResponse) => void;
  onHideToggle: (job: JobListItemResponse) => void;
  busy?: boolean;
}) {
  const detailHref = `/jobs/${job.id}${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`;
  return (
    <article className="job-card">
      <Link className="job-card-body" href={detailHref}>
        <div className="job-card-topline">
          <MatchBadge job={job} />
          <span>
            {job.publishedAt
              ? `Published ${formatDate(job.publishedAt)}`
              : `Collected ${formatDate(job.lastCollectedAt)}`}
          </span>
        </div>
        <h2>{job.title}</h2>
        <p className="job-company">{job.company.name}</p>
        <p className="job-meta">
          {job.location ?? 'Location not listed'} · {formatEnum(job.workplaceType)} ·{' '}
          {formatEnum(job.employmentType)}
        </p>
        <p className="job-meta">
          {job.preferredSource?.sourceName ?? 'Source unavailable'} · {formatGerman(job.analysis)}
        </p>
        {job.match ? (
          <div className="job-card-details">
            {job.match.matchedSkills.length > 0 ? (
              <p>Matched: {job.match.matchedSkills.slice(0, 3).join(' · ')}</p>
            ) : null}
            {job.match.mainConcern ? <p>Concern: {job.match.mainConcern}</p> : null}
          </div>
        ) : (
          <p className="job-card-details">This job has not been fully analyzed yet.</p>
        )}
      </Link>
      <div className="job-card-actions">
        <Link className="secondary-button" href={detailHref}>
          View Details
        </Link>
        {job.preferredSource ? (
          <a
            className="secondary-button"
            href={job.preferredSource.originalUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open original job for ${job.title}`}
          >
            Open Original
          </a>
        ) : null}
        <button
          className="secondary-button"
          type="button"
          disabled={busy}
          onClick={() => onSaveToggle(job)}
        >
          {job.saved ? 'Saved' : 'Save'}
        </button>
        <button
          className="secondary-button danger-text"
          type="button"
          disabled={busy}
          onClick={() => onHideToggle(job)}
        >
          {job.hidden ? 'Unhide' : 'Hide'}
        </button>
      </div>
    </article>
  );
}

export function MatchBadge({
  job,
}: {
  job: Pick<JobListItemResponse, 'analysis'> & {
    match: null | {
      overallScore: number;
      recommendation: string;
      stale: boolean;
    };
  };
}) {
  if (!job.match) {
    return (
      <span className="match-badge neutral">
        {job.analysis ? 'Not Analyzed' : 'Profile Required'}
      </span>
    );
  }
  return (
    <span className={`match-badge ${recommendationTone(job.match.recommendation)}`}>
      {job.match.overallScore}% ·{' '}
      {job.match.stale ? 'Recalculating' : formatEnum(job.match.recommendation)}
    </span>
  );
}

export function formatEnum(value: string): string {
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(value));
}

export function formatGerman(analysis: JobListItemResponse['analysis']): string {
  if (!analysis) {
    return 'German: Not Analyzed';
  }
  const level = analysis.germanLevel ? ` · ${analysis.germanLevel}` : '';
  return `German: ${formatEnum(analysis.germanRequirement)}${level}`;
}

function recommendationTone(value: string): string {
  if (value === 'STRONG_MATCH') {
    return 'strong';
  }
  if (value === 'GOOD_MATCH') {
    return 'good';
  }
  if (value === 'PARTIAL_MATCH') {
    return 'partial';
  }
  return 'low';
}
