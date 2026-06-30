import { cn } from '../../utils/cn.js';

export function Card({ children, className, variant, as: Tag = 'article', ...props }) {
  return (
    <Tag className={cn('card', variant && `card-${variant}`, className)} {...props}>
      {children}
    </Tag>
  );
}
