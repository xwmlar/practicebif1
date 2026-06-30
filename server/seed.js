import 'dotenv/config';
import { db, uid, ensureProgressForTrainee, addAudit } from './db.js';

function upsertGroup(name, description) {
  const existing = db.prepare(`SELECT * FROM groups WHERE name = ?`).get(name);
  if (existing) return existing;
  const id = uid('grp');
  db.prepare(`INSERT INTO groups (id, name, description) VALUES (?, ?, ?)`).run(id, name, description);
  return db.prepare(`SELECT * FROM groups WHERE id = ?`).get(id);
}

function upsertUser({ telegramId, username, fullName, role, groupId, expTotal = 0 }) {
  const existing = db.prepare(`SELECT * FROM users WHERE telegram_id = ?`).get(telegramId);
  if (existing) return existing;
  const id = uid('user');
  db.prepare(`INSERT INTO users (id, telegram_id, username, full_name, role, group_id, exp_total, exp_total_v2, consent_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`)
    .run(id, telegramId, username, fullName, role, groupId || null, Math.min(100, expTotal), expTotal);
  return db.prepare(`SELECT * FROM users WHERE id = ?`).get(id);
}

function createChecklist({ title, description, scope, traineeId, groupId, createdBy, items }) {
  const existing = db.prepare(`SELECT * FROM checklists WHERE title = ?`).get(title);
  if (existing) return existing;
  const id = uid('chk');
  db.prepare(`INSERT INTO checklists (id, title, description, scope, trainee_id, group_id, created_by)
              VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .run(id, title, description, scope, traineeId || null, groupId || null, createdBy);
  const insertItem = db.prepare(`INSERT INTO checklist_items (id, checklist_id, title, description, exp, position)
                                 VALUES (?, ?, ?, ?, ?, ?)`);
  items.forEach((item, i) => insertItem.run(uid('item'), id, item.title, item.description || '', item.exp, i + 1));
  return db.prepare(`SELECT * FROM checklists WHERE id = ?`).get(id);
}

const backend = upsertGroup('Backend Spring 2026', 'Группа практикантов backend-направления');
const frontend = upsertGroup('Frontend Spring 2026', 'Группа практикантов frontend-направления');

const admin = upsertUser({
  telegramId: 'local-admin',
  username: 'admin_demo',
  fullName: 'Администратор Практики',
  role: 'admin'
});

const trainee1 = upsertUser({
  telegramId: 'local-trainee-1',
  username: 'ivanov_demo',
  fullName: 'Иванов Иван Иванович',
  role: 'trainee',
  groupId: backend.id,
  expTotal: 15
});

const trainee2 = upsertUser({
  telegramId: 'local-trainee-2',
  username: 'petrova_demo',
  fullName: 'Петрова Анна Сергеевна',
  role: 'trainee',
  groupId: backend.id,
  expTotal: 40
});

const trainee3 = upsertUser({
  telegramId: 'local-trainee-3',
  username: 'sidorov_demo',
  fullName: 'Сидоров Никита Андреевич',
  role: 'trainee',
  groupId: frontend.id,
  expTotal: 185
});

createChecklist({
  title: 'Общий старт практики',
  description: 'Базовые задания, обязательные для всей группы backend.',
  scope: 'group',
  groupId: backend.id,
  createdBy: admin.id,
  items: [
    { title: 'Подготовить окружение', description: 'Установить IDE, Git, Docker, проверить доступы.', exp: 10 },
    { title: 'Оформить первый pull request', description: 'Создать ветку, сделать коммит и открыть PR.', exp: 15 },
    { title: 'Пройти ревью по кодстайлу', description: 'Исправить замечания наставника.', exp: 20 },
    { title: 'Защитить мини-проект', description: 'Показать результат и ответить на вопросы.', exp: 30 }
  ]
});

createChecklist({
  title: 'Личный план Иванова',
  description: 'Индивидуальные задачи по интеграциям.',
  scope: 'personal',
  traineeId: trainee1.id,
  createdBy: admin.id,
  items: [
    { title: 'Настроить Telegram-бота', description: 'Подготовить токен, проверить polling/webhook.', exp: 20 },
    { title: 'Описать API в README', description: 'Сделать понятное описание эндпоинтов и ролей.', exp: 10 }
  ]
});

for (const trainee of [trainee1, trainee2, trainee3]) ensureProgressForTrainee(trainee.id);

const firstProgress = db.prepare(`SELECT id FROM task_progress WHERE trainee_id = ? ORDER BY created_at ASC LIMIT 1`).get(trainee1.id);
if (firstProgress) {
  db.prepare(`UPDATE task_progress SET status = 'approved', claimed_at = NULL, awarded_exp = 10 WHERE id = ?`).run(firstProgress.id);
}

addAudit({ actorUserId: admin.id, action: 'demo_seeded', entityType: 'system', payload: { users: 4 } });
console.log('Demo data is ready. Fill Telegram settings in .env and sign in through the bot code.');
