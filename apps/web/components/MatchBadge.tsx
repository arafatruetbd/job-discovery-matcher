'use client';

import type { JobListItemResponse } from '@job-matcher/shared';

export function MatchBadge({
  match,
  analysis,
}: {
  match?: JobListItemResponse['match'] | null;
  analysis?: JobListItemResponse['analysis'] | null;
}) {
  if (!match) {
    if (analysis?.status === 'PENDING' || analysis?.status === 'PROCESSING') {
      return <span className="match-badge match-info">Analyzing</span>;
    }
    if (analysis?.status === 'FAILED') {
      return <span className="match-badge match-low">Analysis Failed</span>;
    }
    return <span className="match-badge match-neutral">Not Analyzed</span>;
  }

  const { overallScore, recommendation, stale } = match;
  let tone = 'neutral';
  if (recommendation === 'STRONG_MATCH') tone = 'strong';
  else if (recommendation === 'GOOD_MATCH') tone = 'good';
  else if (recommendation === 'PARTIAL_MATCH') tone = 'partial';
  else if (recommendation === 'LOW_MATCH') tone = 'low';

  const recLabel = recommendation.toLowerCase()
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  return (
    <span className={`match-badge match-${tone}`}>
      {overallScore}% · {stale ? 'Recalculating' : recLabel}
    </span>
  );
}
