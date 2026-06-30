import { cn } from '../../utils/cn.js';

export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div className={cn('empty-state', className)}>
      {Icon ? (
        <div className="empty-state-icon" aria-hidden="true">
          <Icon size={32} strokeWidth={1.6} />
        </div>
      ) : null}
      <strong>{title}</strong>
      {description ? <p>{description}</p> : null}
      {action ? <div className="empty-state-action">{action}</div> : null}
    </div>
  );
}
