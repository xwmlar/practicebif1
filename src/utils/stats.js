import { getVisualStatus, MAX_EXP } from './gamification.js';

export function flattenChecklistItems(checklists = []) {
  return checklists.flatMap(c => c.items || []);
}

export function computeTaskStats(checklists = []) {
  const items = flattenChecklistItems(checklists);
  const total = items.length;
  const completed = items.filter(i => getVisualStatus(i) === 'done').length;
  const ready = items.filter(i => getVisualStatus(i) === 'approved').length;
  const pending = total - completed - ready;
  const percent = total ? Math.round((completed / total) * 100) : 0;
  return { total, completed, ready, pending, percent };
}

export function computeStreak(items = []) {
  const days = new Set(
    items
      .filter(i => i.claimedAt)
      .map(i => i.claimedAt.slice(0, 10))
  );
  if (!days.size) return 0;

  let streak = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);

  while (true) {
    const key = cursor.toISOString().slice(0, 10);
    if (days.has(key)) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else if (streak === 0) {
      cursor.setDate(cursor.getDate() - 1);
      const yesterday = cursor.toISOString().slice(0, 10);
      if (days.has(yesterday)) {
        streak = 1;
        cursor.setDate(cursor.getDate() - 1);
        continue;
      }
      break;
    } else {
      break;
    }
  }
  return streak;
}

export function buildRecentActivity(items = [], limit = 6) {
  return items
    .filter(i => i.claimedAt || i.status === 'approved')
    .map(i => ({
      id: i.id,
      title: i.title,
      type: i.claimedAt ? 'claimed' : 'approved',
      date: i.claimedAt || null,
      exp: i.rewardExp ?? i.exp
    }))
    .sort((a, b) => {
      const da = a.date ? new Date(a.date).getTime() : 0;
      const db = b.date ? new Date(b.date).getTime() : 0;
      return db - da;
    })
    .slice(0, limit);
}

export function buildUpcomingTasks(items = [], limit = 5) {
  return items
    .filter(i => getVisualStatus(i) !== 'done')
    .slice(0, limit)
    .map(i => ({
      id: i.id,
      title: i.title,
      status: getVisualStatus(i),
      exp: i.rewardExp ?? i.exp
    }));
}

export function buildProgressSquares(items = []) {
  return items.map(item => ({
    id: item.id,
    title: item.title,
    done: getVisualStatus(item) === 'done',
    exp: item.rewardExp ?? item.exp
  }));
}

export function computePracticePercent(expTotal) {
  return Math.round((Math.min(MAX_EXP, Number(expTotal) || 0) / MAX_EXP) * 100);
}
