'use client';

export function LoadingSkeleton({
  type = 'table',
  rows = 5,
}: {
  type?: 'table' | 'cards' | 'profile' | 'details' | 'dashboard';
  rows?: number;
}) {
  if (type === 'dashboard') {
    return (
      <div className="skeleton-dashboard animate-pulse" aria-hidden="true">
        <div className="skeleton-row-stat">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="skeleton skeleton-stat-card" style={{ height: '90px', borderRadius: '12px' }} />
          ))}
        </div>
        <div className="skeleton-row-panels" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '24px', margin: '24px 0' }}>
          {[...Array(3)].map((_, i) => (
            <div key={i} className="skeleton skeleton-panel-card" style={{ height: '240px', borderRadius: '12px' }} />
          ))}
        </div>
        <div className="skeleton skeleton-table-card" style={{ height: '300px', borderRadius: '12px' }} />
      </div>
    );
  }

  if (type === 'cards') {
    return (
      <div className="skeleton-cards animate-pulse" aria-hidden="true" style={{ display: 'grid', gap: '16px' }}>
        {[...Array(rows)].map((_, i) => (
          <div key={i} className="skeleton skeleton-job-card" style={{ height: '140px', borderRadius: '12px' }} />
        ))}
      </div>
    );
  }

  if (type === 'profile') {
    return (
      <div className="skeleton-profile animate-pulse" aria-hidden="true" style={{ display: 'grid', gap: '24px' }}>
        <div className="skeleton skeleton-profile-tabs" style={{ height: '48px', borderRadius: '12px' }} />
        <div className="skeleton skeleton-profile-panel" style={{ height: '400px', borderRadius: '12px' }} />
      </div>
    );
  }

  if (type === 'details') {
    return (
      <div className="skeleton-details animate-pulse" aria-hidden="true" style={{ display: 'grid', gap: '24px' }}>
        <div className="skeleton skeleton-details-header" style={{ height: '100px', borderRadius: '12px' }} />
        <div className="skeleton-details-grid" style={{ display: 'grid', gridTemplateColumns: '3fr 1fr', gap: '24px' }}>
          <div className="skeleton skeleton-details-main" style={{ height: '500px', borderRadius: '12px' }} />
          <div className="skeleton skeleton-details-sidebar" style={{ height: '350px', borderRadius: '12px' }} />
        </div>
      </div>
    );
  }

  // Default: table row skeletons
  return (
    <div className="skeleton-table animate-pulse" aria-hidden="true" style={{ display: 'grid', gap: '12px' }}>
      <div className="skeleton skeleton-table-header" style={{ height: '40px', borderRadius: '8px' }} />
      {[...Array(rows)].map((_, i) => (
        <div key={i} className="skeleton skeleton-table-row" style={{ height: '52px', borderRadius: '8px' }} />
      ))}
    </div>
  );
}
