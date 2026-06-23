'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

export function StatCard({
  label,
  value,
  percentage,
  pctType = 'neutral',
  href,
  icon,
}: {
  label: string;
  value: number | string;
  percentage?: number | string;
  pctType?: 'neutral' | 'strong' | 'good' | 'partial' | 'low';
  href?: string;
  icon?: ReactNode;
}) {
  const content = (
    <>
      <div className="stat-card-label-row">
        <span className="stat-card-label">{label}</span>
        {icon && <span className="stat-card-icon">{icon}</span>}
      </div>
      <div className="stat-card-value-row">
        <strong className="stat-card-value">{value}</strong>
        {percentage !== undefined && (
          <span className={`stat-pct ${pctType}`}>
            {percentage}
          </span>
        )}
      </div>
    </>
  );

  if (href) {
    return (
      <Link href={href} className="stat-card stat-card-interactive">
        {content}
      </Link>
    );
  }

  return <div className="stat-card">{content}</div>;
}
