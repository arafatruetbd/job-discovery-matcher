import { Suspense } from 'react';
import { JobDetailPageClient } from './JobDetailPageClient';

export default async function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense
      fallback={
        <main className="app-main">
          <div className="page-shell">Loading job...</div>
        </main>
      }
    >
      <JobDetailPageClient jobId={id} />
    </Suspense>
  );
}
