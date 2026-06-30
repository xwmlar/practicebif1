import { cn } from '../../utils/cn.js';
import { initials } from '../../utils/initials.js';

export function Avatar({ name, size = 'md', className, rank }) {
  const sizes = { sm: 'avatar-sm', md: 'avatar-md', lg: 'avatar-lg' };
  return (
    <div className={cn('avatar', sizes[size] || sizes.md, rank && `avatar-rank-${rank}`, className)} aria-hidden="true">
      {initials(name)}
    </div>
  );
}
