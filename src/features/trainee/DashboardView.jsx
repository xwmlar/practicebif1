import {
  Award, BarChart3, ClipboardList, Flame, Medal, Sparkles, Star, Trophy, Zap
} from 'lucide-react';
import {
  Avatar, Badge, Card, CircularProgress, ProgressBar, ProgressGrid,
  Section, SectionTitle, StatCard
} from '../../components/ui/index.js';
import { LevelTrophy } from '../../components/gamification/LevelTrophy.jsx';
import { getLevelInfo, MAX_EXP } from '../../utils/gamification.js';
import {
  buildProgressSquares, buildRecentActivity, buildUpcomingTasks,
  computePracticePercent, computeStreak, computeTaskStats
} from '../../utils/stats.js';
import { evaluateAchievements, buildAchievementContext } from '../../utils/achievements.js';
import { computeRankPosition } from '../../utils/gamification.js';

const ACTIVITY_ICONS = { claimed: Award, approved: Star };

export function DashboardView({ user, checklists, rank }) {
  const level = getLevelInfo(user.expTotal);
  const stats = computeTaskStats(checklists);
  const streak = computeStreak(checklists.flatMap(c => c.items || []));
  const recent = buildRecentActivity(checklists.flatMap(c => c.items || []));
  const upcoming = buildUpcomingTasks(checklists.flatMap(c => c.items || []));
  const squares = buildProgressSquares(checklists.flatMap(c => c.items || []));
  const achievements = evaluateAchievements(buildAchievementContext({ checklists, expTotal: user.expTotal }));
  const latestAchievements = achievements.filter(a => a.unlocked).slice(-3);

  return (
    <div className="dashboard-view">
      <Section className="hero green-card dashboard-hero">
        <div className="dashboard-hero-main">
          <p className="eyebrow">{level.name}</p>
          <h1>Добро пожаловать, {user.fullName.split(' ')[0]}</h1>
          <p>
            {level.completed
              ? 'Практика завершена. Проверьте достижения и сформируйте грамоту.'
              : 'Отслеживайте прогресс, забирайте награды и поднимайтесь в рейтинге.'}
          </p>
          <ProgressBar value={user.expTotal} />
        </div>
        <div className="dashboard-hero-side">
          <CircularProgress value={computePracticePercent(user.expTotal)} label="практики" />
          <LevelTrophy level={level} />
        </div>
      </Section>

      <div className="stats-grid stats-grid-6">
        <StatCard icon={BarChart3} label="Выполнение" value={`${stats.percent}%`} />
        <StatCard icon={ClipboardList} label="Выполнено" value={stats.completed} />
        <StatCard icon={Sparkles} label="Осталось" value={stats.pending} />
        <StatCard icon={Trophy} label="Рейтинг" value={rank ? `#${rank}` : '—'} />
        <StatCard icon={Zap} label="XP" value={`${user.expTotal}/${MAX_EXP}`} />
        <StatCard icon={Flame} label="Серия" value={`${streak} дн.`} />
      </div>

      <div className="dashboard-grid">
        <Card className="dashboard-panel">
          <SectionTitle title="Progress Grid" subtitle="Каждый квадрат — одно задание. Зелёный выполнен, фиолетовый ожидает." />
          {squares.length ? <ProgressGrid items={squares} /> : <p className="mini">Заданий пока нет.</p>}
        </Card>

        <Card className="dashboard-panel">
          <SectionTitle title="Ближайшие задачи" subtitle="Задания, которые ещё не завершены." />
          <div className="activity-list">
            {upcoming.length ? upcoming.map(task => (
              <div key={task.id} className="activity-row">
                <Badge variant={task.status === 'approved' ? 'reward' : 'info'}>
                  {task.status === 'approved' ? 'Забрать' : 'В процессе'}
                </Badge>
                <div>
                  <strong>{task.title}</strong>
                  <span>{task.exp} EXP</span>
                </div>
              </div>
            )) : <p className="mini">Все задачи выполнены.</p>}
          </div>
        </Card>

        <Card className="dashboard-panel">
          <SectionTitle title="Последние действия" />
          <div className="activity-list">
            {recent.length ? recent.map(item => {
              const Icon = ACTIVITY_ICONS[item.type] || Award;
              return (
                <div key={item.id} className="activity-row">
                  <div className="activity-icon"><Icon size={16} /></div>
                  <div>
                    <strong>{item.title}</strong>
                    <span>{item.type === 'claimed' ? `+${item.exp} EXP получено` : 'Одобрено администратором'}</span>
                  </div>
                </div>
              );
            }) : <p className="mini">Активности пока нет.</p>}
          </div>
        </Card>

        <Card className="dashboard-panel">
          <SectionTitle title="Последние достижения" />
          <div className="achievement-mini-list">
            {latestAchievements.length ? latestAchievements.map(a => (
              <div key={a.id} className="achievement-mini unlocked">
                <Medal size={18} />
                <span>{a.title}</span>
              </div>
            )) : <p className="mini">Выполняйте задания, чтобы открыть достижения.</p>}
          </div>
        </Card>
      </div>
    </div>
  );
}

export function computeTraineeRank(trainees, userId) {
  return computeRankPosition(trainees, userId);
}
