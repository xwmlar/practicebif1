import { cn } from '../../utils/cn.js';

export function Badge({ variant = 'info', children, className }) {
  return <span className={cn('badge', variant, className)}>{children}</span>;
}
