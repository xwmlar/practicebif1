import { Trophy } from 'lucide-react';
import { cn } from '../../utils/cn.js';

function trophyStageFromLevel(level) {
  if (level?.completed) return 4;
  return Math.max(1, Math.min(3, level?.level || 1));
}

export function LevelTrophy({ level, mode = 'compact' }) {
  const stage = trophyStageFromLevel(level);
  const title = level?.completed ? 'Финальный трофей' : `Трофей: ${level?.name || 'Первый уровень'}`;
  return (
    <div className={cn('level-trophy', `trophy-stage-${stage}`, `trophy-${mode}`)} aria-label={title}>
      <span className="trophy-glow" />
      <span className="trophy-ring ring-a" />
      <span className="trophy-ring ring-b" />
      <span className="trophy-spark spark-a">✦</span>
      <span className="trophy-spark spark-b">◆</span>
      <span className="trophy-spark spark-c">✧</span>
      <span className="trophy-crown">♛</span>
      <div className="trophy-core"><Trophy size={mode === 'celebration' ? 112 : 54} strokeWidth={1.8} /></div>
      <span className="trophy-base-label">LVL {stage === 4 ? 'MAX' : stage}</span>
    </div>
  );
}
