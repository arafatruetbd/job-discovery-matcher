'use client';

import type { ReactNode } from 'react';

export interface Column<T> {
  header: ReactNode;
  key: string;
  render?: (item: T, index: number) => ReactNode;
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  emptyState,
  className = '',
}: {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (item: T, index: number) => string;
  emptyState?: ReactNode;
  className?: string;
}) {
  if (!data || data.length === 0) {
    return emptyState ? <>{emptyState}</> : (
      <div className="data-table-empty" style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>
        No data available
      </div>
    );
  }

  return (
    <div className={`data-table-container ${className}`}>
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((col, idx) => (
              <th key={col.key || idx} className={col.className}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((item, rowIdx) => (
            <tr key={keyExtractor(item, rowIdx)}>
              {columns.map((col, colIdx) => (
                <td key={col.key || colIdx} className={col.className}>
                  {col.render ? col.render(item, rowIdx) : (item as any)[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
