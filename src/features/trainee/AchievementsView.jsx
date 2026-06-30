import { Award, Calendar, Crown, Flame, Gem, Medal, Sparkles, Star, Trophy, Zap } from 'lucide-react';
import { Card, EmptyState, SectionTitle } from '../../components/ui/index.js';
import { evaluateAchievements, buildAchievementContext } from '../../utils/achievements.js';
import { cn } from '../../utils/cn.js';

const ICONS = {
  spark: Sparkles,
  star: Star,
  medal: Medal,
  trophy: Trophy,
  crown: Crown,
  flame: Flame,
  zap: Zap,
  gem: Gem,
  calendar: Calendar,
  fire: Flame
};

export function AchievementsView({ checklists, expTotal }) {
  const achievements = evaluateAchievements(buildAchievementContext({ checklists, expTotal }));
  const unlockedCount = achievements.filter(a => a.unlocked).length;

  return (
    <div className="achievements-view">
      <SectionTitle
        title="Достижения"
        subtitle={`Получено ${unlockedCount} из ${achievements.length}. Выполняйте задания и поддерживайте серию активности.`}
      />
      {!achievements.length ? (
        <EmptyState icon={Award} title="Достижений пока нет" description="Начните выполнять задания, чтобы открыть первые награды." />
      ) : (
        <div className="achievements-grid">
          {achievements.map(item => {
            const Icon = ICONS[item.icon] || Award;
            return (
              <Card key={item.id} className={cn('achievement-card', item.unlocked ? 'unlocked' : 'locked')}>
                <div className="achievement-icon-wrap">
                  <Icon size={28} strokeWidth={1.8} />
                </div>
                <strong>{item.title}</strong>
                <p>{item.description}</p>
                <span className={cn('achievement-state', item.unlocked ? 'is-unlocked' : 'is-locked')}>
                  {item.unlocked ? 'Получено' : 'Не получено'}
                </span>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
