import { cn } from '../../utils/cn.js';

export function Spinner({ label = 'Загрузка…', className, size = 'md' }) {
  return (
    <div className={cn('spinner-wrap', `spinner-${size}`, className)} role="status" aria-live="polite">
      <div className="spinner" aria-hidden="true" />
      {label ? <span>{label}</span> : null}
    </div>
  );
}
