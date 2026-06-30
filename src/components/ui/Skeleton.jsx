import { cn } from '../../utils/cn.js';

export function Skeleton({ className, lines = 1 }) {
  if (lines <= 1) {
    return <div className={cn('skeleton', className)} aria-hidden="true" />;
  }
  return (
    <div className={cn('skeleton-group', className)} aria-hidden="true">
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="skeleton" style={{ width: i === lines - 1 ? '72%' : '100%' }} />
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5, cols = 6 }) {
  return (
    <div className="table-skeleton">
      {Array.from({ length: rows }).map((_, row) => (
        <div key={row} className="table-skeleton-row">
          {Array.from({ length: cols }).map((__, col) => (
            <Skeleton key={col} className="table-skeleton-cell" />
          ))}
        </div>
      ))}
    </div>
  );
}
