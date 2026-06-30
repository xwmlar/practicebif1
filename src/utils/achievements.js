import { MAX_EXP } from './gamification.js';
import { computeStreak } from './stats.js';

export const ACHIEVEMENTS = [
  {
    id: 'first_practice',
    title: 'Первая практика',
    description: 'Получите первую награду за выполненное задание.',
    icon: 'spark',
    check: ({ completedTasks }) => completedTasks >= 1
  },
  {
    id: 'tasks_5',
    title: '5 выполненных заданий',
    description: 'Завершите 5 заданий и заберите EXP.',
    icon: 'star',
    check: ({ completedTasks }) => completedTasks >= 5
  },
  {
    id: 'tasks_10',
    title: '10 выполненных заданий',
    description: 'Достигните отметки в 10 завершённых заданий.',
    icon: 'medal',
    check: ({ completedTasks }) => completedTasks >= 10
  },
  {
    id: 'tasks_25',
    title: '25 выполненных заданий',
    description: 'Мастер практики — 25 выполненных заданий.',
    icon: 'trophy',
    check: ({ completedTasks }) => completedTasks >= 25
  },
  {
    id: 'all_done',
    title: 'Все задания завершены',
    description: 'Выполните каждое назначенное задание.',
    icon: 'crown',
    check: ({ totalTasks, completedTasks }) => totalTasks > 0 && completedTasks >= totalTasks
  },
  {
    id: 'level_2',
    title: 'Второй уровень',
    description: 'Наберите 100 EXP и откройте второй уровень.',
    icon: 'flame',
    check: ({ expTotal }) => expTotal >= 100
  },
  {
    id: 'level_3',
    title: 'Третий уровень',
    description: 'Наберите 200 EXP и откройте финальный уровень.',
    icon: 'zap',
    check: ({ expTotal }) => expTotal >= 200
  },
  {
    id: 'complete',
    title: 'Практика завершена',
    description: `Наберите ${MAX_EXP} EXP и завершите практику.`,
    icon: 'gem',
    check: ({ expTotal }) => expTotal >= MAX_EXP
  },
  {
    id: 'streak_7',
    title: '7 дней подряд',
    description: 'Забирайте награды 7 дней подряд.',
    icon: 'calendar',
    check: ({ streak }) => streak >= 7
  },
  {
    id: 'streak_30',
    title: '30 дней подряд',
    description: 'Поддерживайте серию активности 30 дней.',
    icon: 'fire',
    check: ({ streak }) => streak >= 30
  }
];

export function evaluateAchievements(context) {
  return ACHIEVEMENTS.map(def => ({
    ...def,
    unlocked: def.check(context)
  }));
}

export function buildAchievementContext({ checklists = [], expTotal = 0 }) {
  const items = checklists.flatMap(c => c.items || []);
  const completedTasks = items.filter(i => i.claimedAt).length;
  const totalTasks = items.length;
  const streak = computeStreak(items);
  return { completedTasks, totalTasks, expTotal, streak, items };
}
