export const MAX_EXP = 300;

export const LEVELS = [
  { level: 1, theme: 'level-1', name: 'Первый уровень', start: 0, target: 100, color: 'green' },
  { level: 2, theme: 'level-2', name: 'Второй уровень', start: 100, target: 200, color: 'red' },
  { level: 3, theme: 'level-3', name: 'Третий уровень', start: 200, target: 300, color: 'violet' }
];

export function getLevelInfo(exp = 0) {
  const value = Math.max(0, Math.min(MAX_EXP, Number(exp) || 0));
  if (value >= MAX_EXP) {
    return {
      level: 3,
      theme: 'complete',
      name: 'Практика завершена',
      start: 200,
      target: MAX_EXP,
      nextLabel: 'Финал открыт',
      progress: 100,
      totalProgress: 100,
      completed: true
    };
  }
  const level = LEVELS.find(item => value < item.target) || LEVELS[2];
  return {
    ...level,
    nextLabel: `${level.target} EXP`,
    progress: Math.round(((value - level.start) / (level.target - level.start)) * 100),
    totalProgress: Math.round((value / MAX_EXP) * 100),
    completed: false
  };
}

export function crossedLevel(before = 0, after = 0) {
  const previous = getLevelInfo(before).theme;
  const next = getLevelInfo(after).theme;
  return previous !== next ? next : null;
}

export function getVisualStatus(item) {
  if (item?.claimedAt) return 'done';
  if (item?.status === 'approved') return 'approved';
  return 'in_progress';
}

export const visualStatusLabels = {
  in_progress: 'В процессе',
  approved: 'Забрать награду',
  done: 'Готово'
};

export const statusClass = {
  in_progress: 'info',
  approved: 'reward',
  done: 'success'
};

export const assessmentStatusOptions = [
  { value: 'in_progress', label: 'В процессе' },
  { value: 'approved', label: 'Забрать награду' }
];

export function computeXpPoints(exp) {
  return Math.max(0, Number(exp) || 0);
}

export function computeRankPosition(trainees, userId) {
  const sorted = [...trainees].sort((a, b) => b.expTotal - a.expTotal || a.fullName.localeCompare(b.fullName, 'ru'));
  const index = sorted.findIndex(t => t.id === userId);
  return index >= 0 ? index + 1 : null;
}
