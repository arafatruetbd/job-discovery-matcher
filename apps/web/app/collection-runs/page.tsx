import { Suspense } from 'react';
import { CollectionRunsPageClient } from './CollectionRunsPageClient';

export default function CollectionRunsPage() {
  return (
    <Suspense fallback={<main className="app-main" />}>
      <CollectionRunsPageClient />
    </Suspense>
  );
}
