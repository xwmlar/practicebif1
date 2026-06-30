import { getLevelInfo } from '../../utils/gamification.js';
import { cn } from '../../utils/cn.js';
import { LevelTrophy } from './LevelTrophy.jsx';

export function LevelUpModal({ levelUp, onClose }) {
  if (!levelUp) return null;
  const level = getLevelInfo(levelUp.after);
  const title = level.completed ? 'Поздравляем! Практика завершена' : `Поздравляем! Вы достигли: ${level.name}`;
  const subtitle = level.completed
    ? 'Все три уровня пройдены. Открыт финальный режим и кнопка генерации грамоты.'
    : `Новая цель открыта: ${level.nextLabel}. Интерфейс получил новый неоновый стиль.`;
  return (
    <div className="level-up-backdrop" onClick={onClose}>
      <section className={cn('level-up-card', `level-up-${level.theme}`)} onClick={e => e.stopPropagation()}>
        <div className="level-up-particles" aria-hidden="true">
          <span /><span /><span /><span /><span /><span />
        </div>
        <p className="eyebrow">LEVEL UP</p>
        <LevelTrophy level={level} mode="celebration" />
        <h2>{title}</h2>
        <p>{subtitle}</p>
        <div className="level-up-meter">
          <span>{levelUp.before} EXP</span>
          <strong>→</strong>
          <span>{levelUp.after} EXP</span>
        </div>
        <button type="button" className="btn primary" onClick={onClose}>Продолжить</button>
      </section>
    </div>
  );
}
