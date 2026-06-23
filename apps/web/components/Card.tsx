'use client';

import type { ReactNode } from 'react';

export function Card({
  children,
  className = '',
  title,
  subtitle,
  headerAction,
}: {
  children: ReactNode;
  className?: string;
  title?: string | ReactNode;
  subtitle?: string | ReactNode;
  headerAction?: ReactNode;
}) {
  return (
    <div className={`card ${className}`}>
      {title || headerAction ? (
        <div className="card-header">
          <div>
            {title && (typeof title === 'string' ? <h3>{title}</h3> : title)}
            {subtitle && (typeof subtitle === 'string' ? <p className="card-subtitle">{subtitle}</p> : subtitle)}
          </div>
          {headerAction && <div className="card-header-action">{headerAction}</div>}
        </div>
      ) : null}
      <div className="card-content">{children}</div>
    </div>
  );
}
