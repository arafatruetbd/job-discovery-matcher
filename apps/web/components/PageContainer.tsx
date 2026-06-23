'use client';

import type { ReactNode } from 'react';

export function PageContainer({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`page-container-standard ${className}`}>
      {children}
    </div>
  );
}
