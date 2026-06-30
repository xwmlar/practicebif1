import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dbFile = process.env.DB_FILE || path.join(rootDir, 'data', 'practice.sqlite');
fs.mkdirSync(path.dirname(dbFile), { recursive: true });

export const db = new Database(dbFile);
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');

const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
db.exec(schema);

function ensureExpV2Column() {
  const columns = db.prepare(`PRAGMA table_info(users)`).all();
  if (!columns.some(col => col.name === 'exp_total_v2')) {
    db.prepare(`ALTER TABLE users ADD COLUMN exp_total_v2 INTEGER NOT NULL DEFAULT 0`).run();
  }

  // exp_total_v2 is the canonical 0..300 counter. Keep old databases that had a 0..100
  // exp_total constraint from freezing users at 100 EXP.
  db.prepare(`UPDATE users SET exp_total_v2 = exp_total WHERE COALESCE(exp_total_v2, 0) < COALESCE(exp_total, 0)`).run();
  db.prepare(`UPDATE users SET exp_total_v2 = 300 WHERE exp_total_v2 > 300`).run();
}

ensureExpV2Column();


export function uid(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(10).toString('hex')}`;
}

export function nowIso() {
  return new Date().toISOString();
}

export function addAudit({ actorUserId = null, action, entityType, entityId = null, payload = {}, ip = null }) {
  db.prepare(`INSERT INTO audit_log (id, actor_user_id, action, entity_type, entity_id, payload_json, ip)
              VALUES (@id, @actor_user_id, @action, @entity_type, @entity_id, @payload_json, @ip)`).run({
    id: uid('audit'),
    actor_user_id: actorUserId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    payload_json: JSON.stringify(payload),
    ip
  });
}

export function getUserById(id) {
  return db.prepare(`SELECT u.*, g.name AS group_name
                     FROM users u LEFT JOIN groups g ON g.id = u.group_id
                     WHERE u.id = ? AND u.is_active = 1`).get(id);
}

export function getUserByTelegramId(telegramId) {
  return db.prepare(`SELECT * FROM users WHERE telegram_id = ? AND is_active = 1`).get(normalizeTelegramId(telegramId));
}

export function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    role: user.role,
    fullName: user.full_name,
    username: user.username,
    groupId: user.group_id,
    groupName: user.group_name,
    expTotal: Number(user.exp_total_v2 ?? user.exp_total ?? 0),
    passed: Number(user.exp_total_v2 ?? user.exp_total ?? 0) >= 300
  };
}

export function createOrUpdateTelegramUser(telegramUser, role = 'trainee') {
  const telegramId = normalizeTelegramId(telegramUser.id);
  const existing = getUserByTelegramId(telegramId);
  const fullName = [telegramUser.first_name, telegramUser.last_name].filter(Boolean).join(' ') || telegramUser.username || `Telegram ${telegramId}`;
  const username = telegramUser.username || null;
  const safeRole = role === 'admin' ? 'admin' : 'trainee';

  if (existing) {
    db.prepare(`UPDATE users
                SET username = ?,
                    full_name = ?,
                    role = ?,
                    group_id = CASE WHEN ? = 'admin' THEN NULL ELSE group_id END,
                    updated_at = datetime('now')
                WHERE id = ?`).run(username, fullName, safeRole, safeRole, existing.id);
    return getUserById(existing.id);
  }

  const id = uid('user');
  db.prepare(`INSERT INTO users (id, telegram_id, username, full_name, role, consent_at)
              VALUES (?, ?, ?, ?, ?, datetime('now'))`).run(id, telegramId, username, fullName, safeRole);
  return getUserById(id);
}

export function ensureProgressForTrainee(traineeId) {
  const items = db.prepare(`
    SELECT ci.id AS item_id, ci.exp
    FROM checklist_items ci
    JOIN checklists c ON c.id = ci.checklist_id
    JOIN users u ON u.id = ?
    WHERE u.role = 'trainee'
      AND u.is_active = 1
      AND (
        (c.scope = 'personal' AND c.trainee_id = u.id)
        OR (c.scope = 'group' AND c.group_id = u.group_id)
      )
  `).all(traineeId);

  const insert = db.prepare(`INSERT OR IGNORE INTO task_progress (id, trainee_id, item_id, awarded_exp)
                             VALUES (?, ?, ?, ?)`);
  const tx = db.transaction(() => {
    for (const item of items) {
      insert.run(uid('prog'), traineeId, item.item_id, item.exp);
    }
  });
  tx();
}

export function ensureProgressForAllAffectedByChecklist(checklistId) {
  const checklist = db.prepare(`SELECT * FROM checklists WHERE id = ?`).get(checklistId);
  if (!checklist) return;
  let trainees = [];
  if (checklist.scope === 'personal') {
    trainees = [{ id: checklist.trainee_id }];
  } else {
    trainees = db.prepare(`SELECT id FROM users WHERE role = 'trainee' AND is_active = 1 AND group_id = ?`).all(checklist.group_id);
  }
  for (const trainee of trainees) ensureProgressForTrainee(trainee.id);
}

export function sanitizeText(value, max = 2000) {
  if (value === undefined || value === null) return '';
  return String(value).trim().slice(0, max);
}

export function normalizeTelegramId(value) {
  return String(value ?? '').replace(/[^0-9]/g, '').trim();
}

export function adminIdsFromEnv() {
  return new Set((process.env.ADMIN_TELEGRAM_IDS || '')
    .split(',')
    .map(normalizeTelegramId)
    .filter(Boolean));
}

export function isEnvAdminTelegramId(telegramId) {
  return adminIdsFromEnv().has(normalizeTelegramId(telegramId));
}

export function isDbAdminTelegramId(telegramId) {
  const id = normalizeTelegramId(telegramId);
  if (!id) return false;
  const row = db.prepare(`SELECT telegram_id FROM admin_telegram_whitelist WHERE telegram_id = ? AND is_active = 1`).get(id);
  return Boolean(row);
}

export function isTelegramIdAllowedAsAdmin(telegramId) {
  const id = normalizeTelegramId(telegramId);
  return Boolean(id) && (isEnvAdminTelegramId(id) || isDbAdminTelegramId(id));
}

export function getAdminTelegramAllowlist() {
  const envIds = [...adminIdsFromEnv()].map(telegramId => ({ telegramId, source: 'env', isActive: true }));
  const dbIds = db.prepare(`SELECT telegram_id AS telegramId, added_by_telegram_id AS addedByTelegramId, note, is_active AS isActive, created_at AS createdAt
                            FROM admin_telegram_whitelist
                            WHERE is_active = 1
                            ORDER BY created_at ASC`).all()
    .filter(row => !adminIdsFromEnv().has(row.telegramId))
    .map(row => ({ ...row, source: 'bot' }));
  return [...envIds, ...dbIds];
}

export function grantAdminTelegramId({ telegramId, addedByTelegramId = null, note = '' }) {
  const id = normalizeTelegramId(telegramId);
  if (!id) throw new Error('Telegram ID должен состоять из цифр');

  db.prepare(`INSERT INTO admin_telegram_whitelist (id, telegram_id, added_by_telegram_id, note, is_active)
              VALUES (?, ?, ?, ?, 1)
              ON CONFLICT(telegram_id) DO UPDATE SET
                added_by_telegram_id = excluded.added_by_telegram_id,
                note = excluded.note,
                is_active = 1,
                updated_at = datetime('now')`)
    .run(uid('admwl'), id, addedByTelegramId ? normalizeTelegramId(addedByTelegramId) : null, sanitizeText(note, 500));

  const existing = getUserByTelegramId(id);
  if (existing) {
    db.prepare(`UPDATE users SET role = 'admin', group_id = NULL, updated_at = datetime('now') WHERE id = ?`).run(existing.id);
  }
  return { telegramId: id, source: isEnvAdminTelegramId(id) ? 'env' : 'bot' };
}

export function revokeAdminTelegramId({ telegramId }) {
  const id = normalizeTelegramId(telegramId);
  if (!id) throw new Error('Telegram ID должен состоять из цифр');
  if (isEnvAdminTelegramId(id)) {
    const error = new Error('Этот администратор указан в .env. Удалите его из ADMIN_TELEGRAM_IDS и перезапустите сервер.');
    error.code = 'ENV_ADMIN';
    throw error;
  }

  db.prepare(`UPDATE admin_telegram_whitelist SET is_active = 0, updated_at = datetime('now') WHERE telegram_id = ?`).run(id);
  const existing = getUserByTelegramId(id);
  if (existing) {
    db.prepare(`UPDATE users SET role = 'trainee', updated_at = datetime('now') WHERE id = ?`).run(existing.id);
  }
  return { telegramId: id };
}
