import { cn } from '../../utils/cn.js';

export function StatCard({ icon: Icon, label, value, className, style }) {
  return (
    <div className={cn('stat-card', className)} style={style}>
      {Icon ? <Icon size={20} strokeWidth={2} /> : null}
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
