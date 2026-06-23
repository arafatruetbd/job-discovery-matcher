'use client';

export type StatusType = 
  | 'ACTIVE' | 'INACTIVE'
  | 'COMPLETED' | 'PARTIAL' | 'FAILED' | 'PENDING' | 'RUNNING' | 'SKIPPED' | 'SUCCESS';

export function StatusBadge({ status }: { status: string }) {
  const normStatus = (status ?? '').toUpperCase();
  let tone = 'neutral';
  let label = status;

  if (normStatus === 'ACTIVE' || normStatus === 'COMPLETED' || normStatus === 'SUCCESS') {
    tone = 'success';
  } else if (normStatus === 'PARTIAL' || normStatus === 'WARNING') {
    tone = 'warning';
  } else if (normStatus === 'FAILED' || normStatus === 'DANGER') {
    tone = 'danger';
  } else if (normStatus === 'PENDING' || normStatus === 'RUNNING' || normStatus === 'PROCESSING') {
    tone = 'info';
  } else if (normStatus === 'INACTIVE' || normStatus === 'SKIPPED') {
    tone = 'neutral';
  }

  // format label
  label = normStatus.toLowerCase()
    .split(/_|\s+/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  return (
    <span className={`status-badge status-${tone}`} data-status={normStatus}>
      {label}
    </span>
  );
}
