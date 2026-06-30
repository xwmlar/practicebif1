import { cn } from '../../utils/cn.js';
import { Tooltip } from './Tooltip.jsx';

export function ProgressSquare({ title, done, exp, className }) {
  return (
    <Tooltip content={`${title} · ${done ? 'Выполнено' : 'Ожидает'} · ${exp} EXP`}>
      <div
        className={cn('progress-square', done ? 'progress-square-done' : 'progress-square-pending', className)}
        aria-label={`${title}: ${done ? 'выполнено' : 'не выполнено'}`}
      />
    </Tooltip>
  );
}

export function ProgressGrid({ items = [], className }) {
  if (!items.length) return null;
  return (
    <div className={cn('progress-grid', className)}>
      {items.map(item => (
        <ProgressSquare key={item.id} title={item.title} done={item.done} exp={item.exp} />
      ))}
    </div>
  );
}
