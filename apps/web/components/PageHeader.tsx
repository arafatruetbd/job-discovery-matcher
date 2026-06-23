'use client';

import type { ReactNode } from 'react';

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <header className="page-header-standard">
      <div className="page-header-text">
        <h1>{title}</h1>
        <p className="page-header-description">{description}</p>
      </div>
      {action && <div className="page-header-action">{action}</div>}
    </header>
  );
}
