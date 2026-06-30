import { getLevelInfo, MAX_EXP } from '../../utils/gamification.js';
import { cn } from '../../utils/cn.js';

export function ProgressBar({ value, className, showCaption = true }) {
  const safe = Math.max(0, Math.min(MAX_EXP, value || 0));
  const level = getLevelInfo(safe);
  return (
    <div className={cn('progress-wrap', className)} aria-label={`Опыт ${safe} из ${MAX_EXP}`}>
      <div className="progress-top">
        <span>{level.name}</span>
        <strong>{safe} / {level.completed ? MAX_EXP : level.target} EXP</strong>
      </div>
      <div className="progress-bar">
        <div className="progress-bar-fill" style={{ width: `${level.progress}%` }} />
      </div>
      {showCaption ? (
        <div className="progress-caption">
          {level.completed ? 'Все 3 уровня пройдены' : `Цель уровня: ${level.nextLabel}`}
        </div>
      ) : null}
    </div>
  );
}
