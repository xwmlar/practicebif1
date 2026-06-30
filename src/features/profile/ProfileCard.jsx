import { Flame, ShieldCheck, Trophy } from 'lucide-react';
import {
  Avatar, Badge, Card, ProgressBar, ProgressGrid, SectionTitle, StatCard
} from '../../components/ui/index.js';
import { LevelTrophy } from '../../components/gamification/LevelTrophy.jsx';
import { evaluateAchievements, buildAchievementContext } from '../../utils/achievements.js';
import { getLevelInfo, MAX_EXP } from '../../utils/gamification.js';
import {
  buildProgressSquares, buildRecentActivity, computeStreak, computeTaskStats
} from '../../utils/stats.js';

export function ProfileCard({ user, stats = {}, title = 'Личный кабинет', onCertificate, checklists = [] }) {
  const isTrainee = user.role === 'trainee';
  const exp = Number(user.expTotal || 0);
  const level = isTrainee ? getLevelInfo(exp) : null;
  const taskStats = computeTaskStats(checklists);
  const streak = isTrainee ? computeStreak(checklists.flatMap(c => c.items || [])) : 0;
  const achievements = isTrainee ? evaluateAchievements(buildAchievementContext({ checklists, expTotal: exp })) : [];
  const unlocked = achievements.filter(a => a.unlocked);
  const recent = isTrainee ? buildRecentActivity(checklists.flatMap(c => c.items || []), 4) : [];
  const squares = isTrainee ? buildProgressSquares(checklists.flatMap(c => c.items || [])) : [];

  const profileStats = [
    { label: 'Роль', value: user.role === 'admin' ? 'Администратор' : 'Практикант' },
    { label: 'Telegram', value: user.username ? `@${user.username}` : 'Не указан' },
    { label: 'Группа', value: user.groupName || 'Без группы' }
  ];

  if (isTrainee) {
    profileStats.push(
      { label: 'EXP', value: `${exp}/${MAX_EXP}` },
      { label: 'Текущий уровень', value: level.completed ? 'Финал' : level.name },
      { label: 'Готово задач', value: `${stats.completedTasks ?? taskStats.completed}/${stats.totalTasks ?? taskStats.total}` }
    );
  }

  return (
    <section className="profile-grid">
      <Card className="profile-hero-card">
        <div className="profile-avatar-wrap">
          <Avatar name={user.fullName} size="lg" className="profile-avatar" />
          {isTrainee ? <LevelTrophy level={level} /> : <div className="admin-avatar-mark"><ShieldCheck size={54} /></div>}
        </div>
        <div className="profile-info-main">
          <p className="eyebrow">{title}</p>
          <h2>{user.fullName}</h2>
          <p>{isTrainee ? 'Персональный прогресс, уровень, награды и принадлежность к группе.' : 'Профиль администратора с доступом к управлению практикой и профилями практикантов.'}</p>
          {isTrainee ? <ProgressBar value={exp} /> : null}
          {level?.completed && onCertificate ? (
            <button type="button" className="btn primary finish-btn" onClick={onCertificate}>
              <Trophy size={19} /> Завершить практику
            </button>
          ) : null}
        </div>
      </Card>

      {isTrainee ? (
        <div className="profile-stats-row">
          <StatCard icon={Flame} label="Серия дней" value={`${streak}`} />
          <StatCard icon={Trophy} label="Достижения" value={`${unlocked.length}/${achievements.length}`} />
          <StatCard icon={ShieldCheck} label="Прогресс" value={`${taskStats.percent}%`} />
        </div>
      ) : null}

      <Card className="profile-details-card">
        <SectionTitle title="Данные профиля" />
        <div className="profile-data-list">
          {profileStats.map(item => (
            <div key={item.label} className="profile-data-row">
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          ))}
        </div>
      </Card>

      {isTrainee ? (
        <>
          <Card className="profile-details-card">
            <SectionTitle title="Игровая статистика" />
            <div className="profile-metrics">
              <div><span>Всего квестов</span><strong>{stats.totalTasks ?? taskStats.total}</strong></div>
              <div><span>Можно забрать</span><strong>{stats.readyRewards ?? 0}</strong></div>
              <div><span>Готово</span><strong>{stats.completedTasks ?? taskStats.completed}</strong></div>
            </div>
          </Card>

          <Card className="profile-details-card">
            <SectionTitle title="Progress Grid" subtitle="Зелёный — выполнено, фиолетовый — ожидает." />
            {squares.length ? <ProgressGrid items={squares} /> : <p className="mini">Нет назначенных заданий.</p>}
          </Card>

          <Card className="profile-details-card">
            <SectionTitle title="Достижения" />
            <div className="achievement-mini-list">
              {unlocked.length ? unlocked.slice(0, 6).map(a => (
                <div key={a.id} className="achievement-mini unlocked"><Badge variant="success">{a.title}</Badge></div>
              )) : <p className="mini">Достижений пока нет.</p>}
            </div>
          </Card>

          <Card className="profile-details-card">
            <SectionTitle title="Последние действия" />
            <div className="activity-list compact">
              {recent.length ? recent.map(item => (
                <div key={item.id} className="activity-row">
                  <strong>{item.title}</strong>
                  <span>{item.type === 'claimed' ? `+${item.exp} EXP` : 'Одобрено'}</span>
                </div>
              )) : <p className="mini">Активности пока нет.</p>}
            </div>
          </Card>
        </>
      ) : (
        <Card className="profile-details-card">
          <SectionTitle title="Возможности" />
          <div className="profile-data-list">
            <div className="profile-data-row"><span>Рейтинг</span><strong>просмотр всех практикантов</strong></div>
            <div className="profile-data-row"><span>Чек-листы</span><strong>создание и назначение</strong></div>
            <div className="profile-data-row"><span>Оценка</span><strong>выдача наград</strong></div>
          </div>
        </Card>
      )}
    </section>
  );
}
