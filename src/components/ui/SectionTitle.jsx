import { cn } from '../../utils/cn.js';

export function SectionTitle({ eyebrow, title, subtitle, as: Tag = 'h2', action, className }) {
  return (
    <div className={cn('section-title', className)}>
      {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
      <div className="section-title-row">
        <Tag className="section-title-heading">{title}</Tag>
        {action ? <div className="section-title-action">{action}</div> : null}
      </div>
      {subtitle ? <p className="section-subtitle">{subtitle}</p> : null}
    </div>
  );
}
