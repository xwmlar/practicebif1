import { cn } from '../../utils/cn.js';

export function Section({ children, className, ...props }) {
  return (
    <section className={cn('section', className)} {...props}>
      {children}
    </section>
  );
}
