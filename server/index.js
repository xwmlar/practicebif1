import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { db, uid, getUserById, publicUser, addAudit, ensureProgressForTrainee, ensureProgressForAllAffectedByChecklist, sanitizeText, isTelegramIdAllowedAsAdmin } from './db.js';
import { startTelegramBot, makeCodeHash } from './telegramBot.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const app = express();
const PORT = Number(process.env.PORT || 3000);
const SESSION_COOKIE = 'pq_session';
const SESSION_DAYS = 14;
const MAX_EXP_TOTAL = 300;
const isProd = process.env.NODE_ENV === 'production';

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url');
}

function futureIso({ minutes = 0, days = 0 }) {
  const d = new Date();
  d.setMinutes(d.getMinutes() + minutes);
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

function safeParse(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) {
    const error = new Error('Некорректные данные запроса');
    error.status = 400;
    error.details = result.error.flatten();
    throw error;
  }
  return result.data;
}

app.set('trust proxy', 1);
app.use(compression());
app.use(helmet({
  contentSecurityPolicy: isProd ? undefined : false,
  crossOriginEmbedderPolicy: false
}));
app.use(express.json({ limit: '64kb' }));
app.use(cookieParser());

const allowedOrigins = new Set([
  process.env.FRONTEND_ORIGIN || 'http://127.0.0.1:5173',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
]);
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

function rateLimitJsonHandler(req, res, next, options) {
  res.status(options.statusCode).json({
    error: 'Слишком много запросов. Подождите минуту и попробуйте снова.'
  });
}

const commonRateLimitOptions = {
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitJsonHandler
};

const apiLimiter = rateLimit({ windowMs: 60_000, limit: 300, ...commonRateLimitOptions });
const authStartLimiter = rateLimit({ windowMs: 60_000, limit: 20, ...commonRateLimitOptions });
const authPollLimiter = rateLimit({ windowMs: 60_000, limit: 90, ...commonRateLimitOptions });
const claimLimiter = rateLimit({ windowMs: 60_000, limit: 30, ...commonRateLimitOptions });
app.use('/api', apiLimiter);

function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: isProd,
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000
  });
}

function createSession({ userId, req, res }) {
  const token = randomToken(36);
  const tokenHash = sha256(token);
  db.prepare(`INSERT INTO sessions (id, user_id, token_hash, ip, user_agent, expires_at)
              VALUES (?, ?, ?, ?, ?, ?)`).run(uid('sess'), userId, tokenHash, req.ip, req.get('user-agent') || '', futureIso({ days: SESSION_DAYS }));
  setSessionCookie(res, token);
}

function authRequired(req, res, next) {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token) return res.status(401).json({ error: 'Требуется вход' });
  const tokenHash = sha256(token);
  const session = db.prepare(`SELECT * FROM sessions WHERE token_hash = ? AND datetime(expires_at) > datetime('now')`).get(tokenHash);
  if (!session) return res.status(401).json({ error: 'Сессия истекла' });
  let user = getUserById(session.user_id);
  if (!user) return res.status(401).json({ error: 'Пользователь не найден' });
  user = refreshTelegramRole(user);
  db.prepare(`UPDATE sessions SET last_seen_at = datetime('now') WHERE id = ?`).run(session.id);
  req.user = user;
  req.sessionId = session.id;
  next();
}

function refreshTelegramRole(user) {
  if (!user?.telegram_id) return user;
  const targetRole = isTelegramIdAllowedAsAdmin(user.telegram_id) ? 'admin' : 'trainee';
  if (user.role !== targetRole) {
    db.prepare(`UPDATE users
                SET role = ?,
                    group_id = CASE WHEN ? = 'admin' THEN NULL ELSE group_id END,
                    updated_at = datetime('now')
                WHERE id = ?`).run(targetRole, targetRole, user.id);
    return getUserById(user.id);
  }
  return user;
}

function adminRequired(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Доступ только для администратора' });
  next();
}

function getAccessibleItemsQuery() {
  return `
    SELECT
      c.id AS checklist_id, c.title AS checklist_title, c.description AS checklist_description,
      c.scope, c.group_id, c.trainee_id,
      ci.id AS item_id, ci.title AS item_title, ci.description AS item_description, ci.exp AS item_exp, ci.position,
      tp.id AS progress_id, tp.status, COALESCE(tp.awarded_exp, ci.exp) AS reward_exp,
      tp.admin_comment, tp.claimed_at
    FROM checklist_items ci
    JOIN checklists c ON c.id = ci.checklist_id
    JOIN users u ON u.id = ?
    LEFT JOIN task_progress tp ON tp.item_id = ci.id AND tp.trainee_id = u.id
    WHERE u.role = 'trainee'
      AND (
        (c.scope = 'personal' AND c.trainee_id = u.id)
        OR (c.scope = 'group' AND c.group_id = u.group_id)
      )
    ORDER BY c.created_at DESC, ci.position ASC, ci.created_at ASC
  `;
}

function buildChecklistTree(rows) {
  const byId = new Map();
  for (const row of rows) {
    if (!byId.has(row.checklist_id)) {
      byId.set(row.checklist_id, {
        id: row.checklist_id,
        title: row.checklist_title,
        description: row.checklist_description,
        scope: row.scope,
        items: []
      });
    }
    byId.get(row.checklist_id).items.push({
      id: row.item_id,
      title: row.item_title,
      description: row.item_description,
      exp: row.item_exp,
      progressId: row.progress_id,
      status: row.status || 'not_started',
      rewardExp: row.reward_exp ?? row.item_exp,
      adminComment: row.admin_comment || '',
      claimedAt: row.claimed_at
    });
  }
  return [...byId.values()];
}

app.post('/api/auth/start', authStartLimiter, (req, res, next) => {
  try {
    const browserSessionId = randomToken(18);
    const code = String(crypto.randomInt(100000, 999999));
    db.prepare(`INSERT INTO auth_login_codes (id, browser_session_id, code_hash, expires_at)
                VALUES (?, ?, ?, ?)`).run(uid('login'), browserSessionId, makeCodeHash(code), futureIso({ minutes: 10 }));
    res.json({
      sessionId: browserSessionId,
      code,
      expiresInSeconds: 600,
      botUsername: process.env.TELEGRAM_BOT_USERNAME || '',
      telegramLink: process.env.TELEGRAM_BOT_USERNAME ? `https://t.me/${process.env.TELEGRAM_BOT_USERNAME}?start=${code}` : ''
    });
  } catch (error) { next(error); }
});

app.get('/api/auth/poll/:sessionId', authPollLimiter, (req, res, next) => {
  try {
    const sessionId = sanitizeText(req.params.sessionId, 80);
    const record = db.prepare(`SELECT * FROM auth_login_codes WHERE browser_session_id = ?`).get(sessionId);
    if (!record || new Date(record.expires_at).getTime() < Date.now()) {
      return res.status(410).json({ status: 'expired' });
    }
    if (!record.completed_at || !record.user_id) {
      return res.json({ status: 'pending' });
    }
    if (record.used_at) {
      return res.status(409).json({ status: 'used' });
    }
    db.prepare(`UPDATE auth_login_codes SET used_at = datetime('now') WHERE id = ?`).run(record.id);
    createSession({ userId: record.user_id, req, res });
    const user = getUserById(record.user_id);
    res.json({ status: 'authorized', user: publicUser(user) });
  } catch (error) { next(error); }
});

app.post('/api/auth/logout', authRequired, (req, res) => {
  const token = req.cookies?.[SESSION_COOKIE];
  if (token) db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(sha256(token));
  res.clearCookie(SESSION_COOKIE, { path: '/' });
  res.json({ ok: true });
});

app.get('/api/me', authRequired, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

app.get('/api/trainee/checklists', authRequired, (req, res) => {
  if (req.user.role !== 'trainee') return res.status(403).json({ error: 'Страница доступна только практиканту' });
  ensureProgressForTrainee(req.user.id);
  const rows = db.prepare(getAccessibleItemsQuery()).all(req.user.id);
  res.json({
    user: publicUser(getUserById(req.user.id)),
    checklists: buildChecklistTree(rows)
  });
});

app.get('/api/trainee/rating', authRequired, (req, res) => {
  if (req.user.role !== 'trainee') return res.status(403).json({ error: 'Доступ только для практиканта' });
  const search = `%${sanitizeText(req.query.search || '', 120).toLowerCase()}%`;
  const groupFilter = sanitizeText(req.query.groupId || '', 80);
  const params = [search];
  let groupClause = '';
  if (groupFilter) {
    groupClause = ' AND u.group_id = ?';
    params.push(groupFilter);
  }
  const trainees = db.prepare(`
    SELECT
      u.id, u.full_name AS fullName, u.username,
      COALESCE(u.exp_total_v2, u.exp_total) AS expTotal,
      g.id AS groupId, g.name AS groupName,
      COALESCE(SUM(CASE WHEN tp.claimed_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS tasksCompleted,
      COUNT(DISTINCT tp.id) AS tasksTotal
    FROM users u
    LEFT JOIN groups g ON g.id = u.group_id
    LEFT JOIN task_progress tp ON tp.trainee_id = u.id
    WHERE u.role = 'trainee' AND u.is_active = 1 AND lower(u.full_name) LIKE ?${groupClause}
    GROUP BY u.id
    ORDER BY expTotal DESC, u.full_name COLLATE NOCASE ASC
  `).all(...params);
  const ranked = trainees.map((row, index) => ({ ...row, rank: index + 1 }));
  const myRank = ranked.find(r => r.id === req.user.id)?.rank ?? null;
  res.json({
    trainees: ranked,
    myRank,
    groups: db.prepare(`SELECT id, name FROM groups ORDER BY name COLLATE NOCASE ASC`).all()
  });
});

app.post('/api/trainee/claim/:progressId', authRequired, claimLimiter, (req, res, next) => {
  try {
    if (req.user.role !== 'trainee') return res.status(403).json({ error: 'Доступ только для практиканта' });
    const progressId = sanitizeText(req.params.progressId, 80);
    const tx = db.transaction(() => {
      const progress = db.prepare(`
        SELECT tp.*, ci.exp AS item_exp, ci.title AS item_title
        FROM task_progress tp
        JOIN checklist_items ci ON ci.id = tp.item_id
        WHERE tp.id = ? AND tp.trainee_id = ?
      `).get(progressId, req.user.id);
      if (!progress) {
        const error = new Error('Награда не найдена'); error.status = 404; throw error;
      }
      if (progress.status !== 'approved') {
        const error = new Error('Награду можно забрать только после подтверждения администратором'); error.status = 409; throw error;
      }
      if (progress.claimed_at) {
        const error = new Error('Награда уже получена'); error.status = 409; throw error;
      }
      const reward = Math.max(0, Math.min(100, progress.awarded_exp ?? progress.item_exp));
      const user = getUserById(req.user.id);
      const before = Number(user.exp_total_v2 ?? user.exp_total ?? 0);
      const after = Math.min(MAX_EXP_TOTAL, before + reward);
      const effectiveReward = Math.max(0, after - before);
      db.prepare(`UPDATE task_progress SET claimed_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`).run(progress.id);
      db.prepare(`UPDATE users SET exp_total = ?, exp_total_v2 = ?, updated_at = datetime('now') WHERE id = ?`).run(Math.min(100, after), after, req.user.id);
      const updatedUser = getUserById(req.user.id);
      addAudit({ actorUserId: req.user.id, action: 'reward_claimed', entityType: 'task_progress', entityId: progress.id, payload: { reward: effectiveReward, before, after }, ip: req.ip });
      return { reward: effectiveReward, before, after, passed: after >= MAX_EXP_TOTAL, user: publicUser(updatedUser) };
    });
    res.json(tx());
  } catch (error) { next(error); }
});

app.get('/api/admin/trainees', authRequired, adminRequired, (req, res) => {
  const search = `%${sanitizeText(req.query.search || '', 120).toLowerCase()}%`;
  const sort = sanitizeText(req.query.sort || 'rating', 30);
  const orderBy = sort === 'alphabet' ? 'u.full_name COLLATE NOCASE ASC' : 'expSort DESC, u.full_name COLLATE NOCASE ASC';
  const trainees = db.prepare(`
    SELECT
      u.id, u.full_name AS fullName, u.username, COALESCE(u.exp_total_v2, u.exp_total) AS expTotal, COALESCE(u.exp_total_v2, u.exp_total) AS expSort, u.is_active AS isActive,
      g.id AS groupId, g.name AS groupName,
      COALESCE(SUM(CASE WHEN tp.status = 'approved' AND tp.claimed_at IS NULL THEN COALESCE(tp.awarded_exp, ci.exp) ELSE 0 END), 0) AS pendingExp,
      COUNT(DISTINCT tp.id) AS tasksTotal,
      COALESCE(SUM(CASE WHEN tp.status = 'approved' THEN 1 ELSE 0 END), 0) AS tasksApproved
    FROM users u
    LEFT JOIN groups g ON g.id = u.group_id
    LEFT JOIN task_progress tp ON tp.trainee_id = u.id
    LEFT JOIN checklist_items ci ON ci.id = tp.item_id
    WHERE u.role = 'trainee' AND lower(u.full_name) LIKE ?
    GROUP BY u.id
    ORDER BY ${orderBy}
  `).all(search);
  res.json({ trainees });
});

app.post('/api/admin/trainees', authRequired, adminRequired, (req, res, next) => {
  try {
    const data = safeParse(z.object({
      fullName: z.string().min(2).max(160),
      username: z.string().max(80).optional().nullable(),
      groupId: z.string().max(80).optional().nullable()
    }), req.body);
    if (data.groupId) {
      const group = db.prepare(`SELECT id FROM groups WHERE id = ?`).get(data.groupId);
      if (!group) return res.status(404).json({ error: 'Группа не найдена' });
    }
    const id = uid('user');
    db.prepare(`INSERT INTO users (id, full_name, username, role, group_id, consent_at)
                VALUES (?, ?, ?, 'trainee', ?, datetime('now'))`).run(id, sanitizeText(data.fullName, 160), sanitizeText(data.username, 80) || null, data.groupId || null);
    addAudit({ actorUserId: req.user.id, action: 'trainee_created', entityType: 'user', entityId: id, ip: req.ip });
    res.status(201).json({ trainee: publicUser(getUserById(id)) });
  } catch (error) { next(error); }
});

app.patch('/api/admin/trainees/:id', authRequired, adminRequired, (req, res, next) => {
  try {
    const data = safeParse(z.object({
      fullName: z.string().min(2).max(160).optional(),
      username: z.string().max(80).nullable().optional(),
      groupId: z.string().max(80).nullable().optional(),
      isActive: z.boolean().optional()
    }), req.body);
    const target = db.prepare(`SELECT * FROM users WHERE id = ? AND role = 'trainee'`).get(req.params.id);
    if (!target) return res.status(404).json({ error: 'Практикант не найден' });
    if (data.groupId) {
      const group = db.prepare(`SELECT id FROM groups WHERE id = ?`).get(data.groupId);
      if (!group) return res.status(404).json({ error: 'Группа не найдена' });
    }
    db.prepare(`UPDATE users SET
      full_name = COALESCE(?, full_name),
      username = CASE WHEN ? THEN ? ELSE username END,
      group_id = CASE WHEN ? THEN ? ELSE group_id END,
      is_active = CASE WHEN ? THEN ? ELSE is_active END,
      updated_at = datetime('now')
      WHERE id = ?`).run(
      data.fullName ? sanitizeText(data.fullName, 160) : null,
      Object.prototype.hasOwnProperty.call(data, 'username') ? 1 : 0, data.username ? sanitizeText(data.username, 80) : null,
      Object.prototype.hasOwnProperty.call(data, 'groupId') ? 1 : 0, data.groupId || null,
      Object.prototype.hasOwnProperty.call(data, 'isActive') ? 1 : 0, data.isActive ? 1 : 0,
      target.id
    );
    ensureProgressForTrainee(target.id);
    addAudit({ actorUserId: req.user.id, action: 'trainee_updated', entityType: 'user', entityId: target.id, payload: data, ip: req.ip });
    res.json({ trainee: publicUser(getUserById(target.id)) });
  } catch (error) { next(error); }
});

app.get('/api/admin/groups', authRequired, adminRequired, (req, res) => {
  const groups = db.prepare(`
    SELECT g.*, COUNT(u.id) AS membersCount
    FROM groups g LEFT JOIN users u ON u.group_id = g.id AND u.role = 'trainee'
    GROUP BY g.id
    ORDER BY g.name COLLATE NOCASE ASC
  `).all();
  res.json({ groups });
});

app.post('/api/admin/groups', authRequired, adminRequired, (req, res, next) => {
  try {
    const data = safeParse(z.object({ name: z.string().min(2).max(120), description: z.string().max(1000).optional() }), req.body);
    const id = uid('grp');
    db.prepare(`INSERT INTO groups (id, name, description) VALUES (?, ?, ?)`)
      .run(id, sanitizeText(data.name, 120), sanitizeText(data.description, 1000));
    addAudit({ actorUserId: req.user.id, action: 'group_created', entityType: 'group', entityId: id, ip: req.ip });
    res.status(201).json({ group: db.prepare(`SELECT * FROM groups WHERE id = ?`).get(id) });
  } catch (error) { next(error); }
});

app.post('/api/admin/groups/:id/members', authRequired, adminRequired, (req, res, next) => {
  try {
    const data = safeParse(z.object({ userId: z.string().min(3) }), req.body);
    const group = db.prepare(`SELECT id FROM groups WHERE id = ?`).get(req.params.id);
    const trainee = db.prepare(`SELECT id FROM users WHERE id = ? AND role = 'trainee'`).get(data.userId);
    if (!group || !trainee) return res.status(404).json({ error: 'Группа или практикант не найдены' });
    db.prepare(`UPDATE users SET group_id = ?, updated_at = datetime('now') WHERE id = ?`).run(group.id, trainee.id);
    ensureProgressForTrainee(trainee.id);
    addAudit({ actorUserId: req.user.id, action: 'group_member_added', entityType: 'group', entityId: group.id, payload: { traineeId: trainee.id }, ip: req.ip });
    res.json({ ok: true });
  } catch (error) { next(error); }
});

app.delete('/api/admin/groups/:id/members/:userId', authRequired, adminRequired, (req, res) => {
  db.prepare(`UPDATE users SET group_id = NULL, updated_at = datetime('now') WHERE id = ? AND role = 'trainee' AND group_id = ?`).run(req.params.userId, req.params.id);
  addAudit({ actorUserId: req.user.id, action: 'group_member_removed', entityType: 'group', entityId: req.params.id, payload: { traineeId: req.params.userId }, ip: req.ip });
  res.json({ ok: true });
});

app.get('/api/admin/checklists', authRequired, adminRequired, (req, res) => {
  const rows = db.prepare(`
    SELECT c.*, g.name AS groupName, u.full_name AS traineeName, creator.full_name AS createdByName,
           COUNT(ci.id) AS itemsCount, COALESCE(SUM(ci.exp), 0) AS totalExp
    FROM checklists c
    LEFT JOIN groups g ON g.id = c.group_id
    LEFT JOIN users u ON u.id = c.trainee_id
    LEFT JOIN users creator ON creator.id = c.created_by
    LEFT JOIN checklist_items ci ON ci.checklist_id = c.id
    GROUP BY c.id
    ORDER BY c.created_at DESC
  `).all();
  const items = db.prepare(`SELECT * FROM checklist_items ORDER BY position ASC, created_at ASC`).all();
  const itemsByChecklist = new Map();
  for (const item of items) {
    if (!itemsByChecklist.has(item.checklist_id)) itemsByChecklist.set(item.checklist_id, []);
    itemsByChecklist.get(item.checklist_id).push(item);
  }
  res.json({ checklists: rows.map(row => ({ ...row, items: itemsByChecklist.get(row.id) || [] })) });
});

app.post('/api/admin/checklists', authRequired, adminRequired, (req, res, next) => {
  try {
    const data = safeParse(z.object({
      title: z.string().min(2).max(160),
      description: z.string().max(1500).optional(),
      scope: z.enum(['personal', 'group']),
      traineeId: z.string().optional().nullable(),
      groupId: z.string().optional().nullable()
    }), req.body);
    if (data.scope === 'personal') {
      const trainee = db.prepare(`SELECT id FROM users WHERE id = ? AND role = 'trainee'`).get(data.traineeId);
      if (!trainee) return res.status(404).json({ error: 'Практикант не найден' });
    }
    if (data.scope === 'group') {
      const group = db.prepare(`SELECT id FROM groups WHERE id = ?`).get(data.groupId);
      if (!group) return res.status(404).json({ error: 'Группа не найдена' });
    }
    const id = uid('chk');
    db.prepare(`INSERT INTO checklists (id, title, description, scope, trainee_id, group_id, created_by)
                VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
      id,
      sanitizeText(data.title, 160),
      sanitizeText(data.description, 1500),
      data.scope,
      data.scope === 'personal' ? data.traineeId : null,
      data.scope === 'group' ? data.groupId : null,
      req.user.id
    );
    addAudit({ actorUserId: req.user.id, action: 'checklist_created', entityType: 'checklist', entityId: id, payload: data, ip: req.ip });
    res.status(201).json({ checklist: db.prepare(`SELECT * FROM checklists WHERE id = ?`).get(id) });
  } catch (error) { next(error); }
});

app.post('/api/admin/checklists/:id/items', authRequired, adminRequired, (req, res, next) => {
  try {
    const checklist = db.prepare(`SELECT * FROM checklists WHERE id = ?`).get(req.params.id);
    if (!checklist) return res.status(404).json({ error: 'Чек-лист не найден' });
    const data = safeParse(z.object({
      title: z.string().min(2).max(160),
      description: z.string().max(1500).optional(),
      exp: z.number().int().min(0).max(100),
      position: z.number().int().min(0).max(9999).optional()
    }), req.body);
    const id = uid('item');
    db.prepare(`INSERT INTO checklist_items (id, checklist_id, title, description, exp, position)
                VALUES (?, ?, ?, ?, ?, ?)`)
      .run(id, checklist.id, sanitizeText(data.title, 160), sanitizeText(data.description, 1500), data.exp, data.position || 0);
    ensureProgressForAllAffectedByChecklist(checklist.id);
    addAudit({ actorUserId: req.user.id, action: 'checklist_item_created', entityType: 'checklist_item', entityId: id, payload: data, ip: req.ip });
    res.status(201).json({ item: db.prepare(`SELECT * FROM checklist_items WHERE id = ?`).get(id) });
  } catch (error) { next(error); }
});

app.patch('/api/admin/items/:id', authRequired, adminRequired, (req, res, next) => {
  try {
    const item = db.prepare(`SELECT * FROM checklist_items WHERE id = ?`).get(req.params.id);
    if (!item) return res.status(404).json({ error: 'Задача не найдена' });
    const data = safeParse(z.object({
      title: z.string().min(2).max(160).optional(),
      description: z.string().max(1500).optional(),
      exp: z.number().int().min(0).max(100).optional(),
      position: z.number().int().min(0).max(9999).optional()
    }), req.body);
    db.prepare(`UPDATE checklist_items SET
      title = COALESCE(?, title), description = COALESCE(?, description), exp = COALESCE(?, exp), position = COALESCE(?, position), updated_at = datetime('now')
      WHERE id = ?`).run(
      data.title ? sanitizeText(data.title, 160) : null,
      Object.prototype.hasOwnProperty.call(data, 'description') ? sanitizeText(data.description, 1500) : null,
      data.exp ?? null,
      data.position ?? null,
      item.id
    );
    if (Object.prototype.hasOwnProperty.call(data, 'exp')) {
      db.prepare(`UPDATE task_progress SET awarded_exp = ? WHERE item_id = ? AND claimed_at IS NULL`).run(data.exp, item.id);
    }
    addAudit({ actorUserId: req.user.id, action: 'checklist_item_updated', entityType: 'checklist_item', entityId: item.id, payload: data, ip: req.ip });
    res.json({ item: db.prepare(`SELECT * FROM checklist_items WHERE id = ?`).get(item.id) });
  } catch (error) { next(error); }
});

app.delete('/api/admin/items/:id', authRequired, adminRequired, (req, res) => {
  db.prepare(`DELETE FROM checklist_items WHERE id = ?`).run(req.params.id);
  addAudit({ actorUserId: req.user.id, action: 'checklist_item_deleted', entityType: 'checklist_item', entityId: req.params.id, ip: req.ip });
  res.json({ ok: true });
});

app.get('/api/admin/progress/:traineeId', authRequired, adminRequired, (req, res) => {
  const trainee = db.prepare(`SELECT * FROM users WHERE id = ? AND role = 'trainee'`).get(req.params.traineeId);
  if (!trainee) return res.status(404).json({ error: 'Практикант не найден' });
  ensureProgressForTrainee(trainee.id);
  const rows = db.prepare(getAccessibleItemsQuery()).all(trainee.id);
  res.json({ trainee: publicUser(getUserById(trainee.id)), checklists: buildChecklistTree(rows) });
});

app.patch('/api/admin/progress/:progressId', authRequired, adminRequired, (req, res, next) => {
  try {
    const progress = db.prepare(`SELECT * FROM task_progress WHERE id = ?`).get(req.params.progressId);
    if (!progress) return res.status(404).json({ error: 'Запись прогресса не найдена' });
    const data = safeParse(z.object({
      status: z.enum(['not_started', 'in_progress', 'review', 'approved', 'rejected']).optional(),
      awardedExp: z.number().int().min(0).max(100).optional(),
      adminComment: z.string().max(1500).optional()
    }), req.body);
    db.prepare(`UPDATE task_progress SET
      status = COALESCE(?, status),
      awarded_exp = COALESCE(?, awarded_exp),
      admin_comment = COALESCE(?, admin_comment),
      updated_by = ?,
      updated_at = datetime('now')
      WHERE id = ?`).run(
      data.status || null,
      data.awardedExp ?? null,
      Object.prototype.hasOwnProperty.call(data, 'adminComment') ? sanitizeText(data.adminComment, 1500) : null,
      req.user.id,
      progress.id
    );
    addAudit({ actorUserId: req.user.id, action: 'progress_updated', entityType: 'task_progress', entityId: progress.id, payload: data, ip: req.ip });
    res.json({ progress: db.prepare(`SELECT * FROM task_progress WHERE id = ?`).get(progress.id) });
  } catch (error) { next(error); }
});

app.get('/api/admin/audit', authRequired, adminRequired, (req, res) => {
  const rows = db.prepare(`SELECT a.*, u.full_name AS actorName
                           FROM audit_log a LEFT JOIN users u ON u.id = a.actor_user_id
                           ORDER BY a.created_at DESC LIMIT 120`).all();
  res.json({ audit: rows });
});

if (isProd) {
  const dist = path.join(rootDir, 'dist');
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((req, res) => {
  res.status(404).json({ error: 'Маршрут не найден' });
});

app.use((err, req, res, next) => {
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({
    error: status >= 500 ? 'Внутренняя ошибка сервера' : err.message,
    details: status < 500 ? err.details : undefined
  });
});

startTelegramBot();

app.listen(PORT, '127.0.0.1', () => {
  console.log(`Practice Quest API: http://127.0.0.1:${PORT}`);
});
