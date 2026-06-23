import { Suspense } from 'react';
import { JobsPageClient } from './JobsPageClient';

export default function JobsPage() {
  return (
    <Suspense
      fallback={
        <main className="app-main">
          <div className="page-shell">Loading jobs...</div>
        </main>
      }
    >
      <JobsPageClient />
    </Suspense>
  );
}
