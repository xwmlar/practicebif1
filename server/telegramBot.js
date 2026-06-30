import crypto from 'node:crypto';
import { Markup, Telegraf } from 'telegraf';
import {
  addAudit,
  createOrUpdateTelegramUser,
  db,
  getAdminTelegramAllowlist,
  getUserByTelegramId,
  grantAdminTelegramId,
  isEnvAdminTelegramId,
  isTelegramIdAllowedAsAdmin,
  normalizeTelegramId,
  nowIso,
  revokeAdminTelegramId
} from './db.js';

const pepper = process.env.SESSION_PEPPER || 'dev-pepper-change-me';
const pendingAdminActions = new Map();

function hashCode(code) {
  return crypto.createHash('sha256').update(`${code}:${pepper}`).digest('hex');
}

function isBootstrapBotAdmin(ctx) {
  return isEnvAdminTelegramId(ctx.from?.id);
}

function ensureBootstrapBotAdmin(ctx) {
  if (isBootstrapBotAdmin(ctx)) return true;
  ctx.reply('Доступ запрещён. Админ-панель Telegram доступна только Telegram ID, указанным в ADMIN_TELEGRAM_IDS файла .env.').catch(() => {});
  return false;
}

function adminKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('📋 Список админов', 'admin:list')],
    [Markup.button.callback('➕ Добавить Telegram ID', 'admin:add')],
    [Markup.button.callback('➖ Удалить Telegram ID', 'admin:remove')],
    [Markup.button.callback('ℹ️ Команды', 'admin:help')]
  ]);
}

function adminHelpText(ctx) {
  return [
    '🛡 Админ-панель Practice Quest',
    '',
    `Ваш Telegram ID: ${ctx.from?.id}`,
    '',
    'Доступ к этой панели есть только у админов из .env: ADMIN_TELEGRAM_IDS.',
    '',
    'Что можно сделать:',
    '• добавить Telegram ID в список будущих админов сайта;',
    '• посмотреть список разрешённых админов;',
    '• удалить ID из списка, добавленного через бота.',
    '',
    'Команды:',
    '/admins — список админов сайта',
    '/addadmin 123456789 — добавить ID в админы сайта',
    '/deladmin 123456789 — удалить ID из списка бота',
    '/myid — показать свой Telegram ID',
    '',
    'Важно: ID из .env удалить через бота нельзя. Для этого измените ADMIN_TELEGRAM_IDS и перезапустите сервер.'
  ].join('\n');
}

function formatAdminList() {
  const rows = getAdminTelegramAllowlist();
  if (!rows.length) return 'Список админов пуст. Добавьте bootstrap-админа в ADMIN_TELEGRAM_IDS.';
  const lines = rows.map((row, index) => {
    const label = row.source === 'env' ? 'env, root-доступ к /admin' : 'бот-список';
    return `${index + 1}. ${row.telegramId} — ${label}`;
  });
  return ['Разрешённые Telegram ID для роли администратора на сайте:', '', ...lines].join('\n');
}

function parseTelegramIdFromText(text) {
  const [telegramId] = String(text || '').match(/\d{4,}/g) || [];
  return normalizeTelegramId(telegramId);
}

async function addAdminFromText(ctx, text) {
  const telegramId = parseTelegramIdFromText(text);
  if (!telegramId) {
    await ctx.reply('Не нашёл Telegram ID. Пришлите только число, например: 123456789');
    return;
  }
  const result = grantAdminTelegramId({
    telegramId,
    addedByTelegramId: String(ctx.from.id),
    note: `Added from Telegram bot by ${ctx.from.id}`
  });
  addAudit({
    actorUserId: getUserByTelegramId(ctx.from.id)?.id || null,
    action: 'bot_admin_granted',
    entityType: 'admin_telegram_whitelist',
    entityId: result.telegramId,
    payload: { telegramId: result.telegramId, by: String(ctx.from.id), at: nowIso() }
  });
  await ctx.reply(`Готово ✅ Telegram ID ${result.telegramId} теперь будет входить на сайт как админ. Если этот пользователь уже был практикантом, роль в базе уже обновлена.`);
}

async function removeAdminFromText(ctx, text) {
  const telegramId = parseTelegramIdFromText(text);
  if (!telegramId) {
    await ctx.reply('Не нашёл Telegram ID. Пришлите только число, например: 123456789');
    return;
  }
  try {
    const result = revokeAdminTelegramId({ telegramId });
    addAudit({
      actorUserId: getUserByTelegramId(ctx.from.id)?.id || null,
      action: 'bot_admin_revoked',
      entityType: 'admin_telegram_whitelist',
      entityId: result.telegramId,
      payload: { telegramId: result.telegramId, by: String(ctx.from.id), at: nowIso() }
    });
    await ctx.reply(`Готово ✅ Telegram ID ${result.telegramId} удалён из бот-списка админов. При следующем входе на сайт он получит роль практиканта.`);
  } catch (error) {
    await ctx.reply(error.message || 'Не удалось удалить администратора.');
  }
}

export async function completeTelegramLogin(code, telegramUser) {
  const codeHash = hashCode(String(code).trim());
  const pending = db.prepare(`SELECT * FROM auth_login_codes
                              WHERE code_hash = ?
                                AND completed_at IS NULL
                                AND used_at IS NULL
                                AND datetime(expires_at) > datetime('now')`).get(codeHash);
  if (!pending) {
    return { ok: false, reason: 'Код не найден или истёк. Откройте сайт и получите новый код.' };
  }

  const role = isTelegramIdAllowedAsAdmin(telegramUser.id) ? 'admin' : 'trainee';
  const user = createOrUpdateTelegramUser(telegramUser, role);

  db.prepare(`UPDATE auth_login_codes
              SET user_id = ?, telegram_user_json = ?, completed_at = datetime('now')
              WHERE id = ?`).run(user.id, JSON.stringify(telegramUser), pending.id);

  addAudit({
    actorUserId: user.id,
    action: 'telegram_login_completed',
    entityType: 'auth_login_code',
    entityId: pending.id,
    payload: { telegramId: String(telegramUser.id), role, at: nowIso() }
  });

  return { ok: true, user };
}

export function startTelegramBot() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.log('[telegram] TELEGRAM_BOT_TOKEN is empty: Telegram login is disabled. Fill TELEGRAM_BOT_TOKEN and TELEGRAM_BOT_USERNAME in .env.');
    return null;
  }

  const bot = new Telegraf(token);

  bot.command('myid', async (ctx) => {
    await ctx.reply(`Ваш Telegram ID: ${ctx.from.id}`);
  });

  bot.command('admin', async (ctx) => {
    if (!ensureBootstrapBotAdmin(ctx)) return;
    pendingAdminActions.delete(String(ctx.from.id));
    await ctx.reply(adminHelpText(ctx), adminKeyboard());
  });

  bot.command('admins', async (ctx) => {
    if (!ensureBootstrapBotAdmin(ctx)) return;
    await ctx.reply(formatAdminList());
  });

  bot.command('addadmin', async (ctx) => {
    if (!ensureBootstrapBotAdmin(ctx)) return;
    await addAdminFromText(ctx, ctx.message.text);
  });

  bot.command(['deladmin', 'removeadmin'], async (ctx) => {
    if (!ensureBootstrapBotAdmin(ctx)) return;
    await removeAdminFromText(ctx, ctx.message.text);
  });

  bot.action('admin:list', async (ctx) => {
    if (!ensureBootstrapBotAdmin(ctx)) return;
    await ctx.answerCbQuery();
    await ctx.reply(formatAdminList());
  });

  bot.action('admin:help', async (ctx) => {
    if (!ensureBootstrapBotAdmin(ctx)) return;
    await ctx.answerCbQuery();
    await ctx.reply(adminHelpText(ctx), adminKeyboard());
  });

  bot.action('admin:add', async (ctx) => {
    if (!ensureBootstrapBotAdmin(ctx)) return;
    await ctx.answerCbQuery();
    pendingAdminActions.set(String(ctx.from.id), 'add');
    await ctx.reply('Пришлите Telegram ID пользователя, которого нужно добавить в админы сайта. Пример: 123456789');
  });

  bot.action('admin:remove', async (ctx) => {
    if (!ensureBootstrapBotAdmin(ctx)) return;
    await ctx.answerCbQuery();
    pendingAdminActions.set(String(ctx.from.id), 'remove');
    await ctx.reply('Пришлите Telegram ID, который нужно удалить из бот-списка админов. ID из .env через бота удалить нельзя.');
  });

  bot.start(async (ctx) => {
    const maybeCode = ctx.startPayload || '';
    const code = maybeCode.replace(/[^0-9]/g, '');
    if (!code) {
      await ctx.reply([
        'Откройте сайт Practice Quest, получите код входа и отправьте его сюда.',
        `Ваш Telegram ID: ${ctx.from.id}`,
        isBootstrapBotAdmin(ctx) ? 'Для админ-панели бота используйте /admin.' : ''
      ].filter(Boolean).join('\n'));
      return;
    }
    const result = await completeTelegramLogin(code, ctx.from);
    if (result.ok) {
      const roleText = result.user.role === 'admin' ? 'админ' : 'практикант';
      await ctx.reply(`Готово ✅ Вы вошли как ${roleText}. Вернитесь на сайт — вход подтверждён.`);
    } else {
      await ctx.reply(result.reason);
    }
  });

  bot.on('text', async (ctx) => {
    const text = ctx.message.text || '';
    if (text.startsWith('/')) return;

    const actorId = String(ctx.from.id);
    const pendingAction = pendingAdminActions.get(actorId);
    if (pendingAction && isBootstrapBotAdmin(ctx)) {
      pendingAdminActions.delete(actorId);
      if (pendingAction === 'add') return addAdminFromText(ctx, text);
      if (pendingAction === 'remove') return removeAdminFromText(ctx, text);
    }

    const code = text.replace(/[^0-9]/g, '');
    if (!code) {
      await ctx.reply('Отправьте числовой код, который показан на сайте. Ваш Telegram ID можно узнать командой /myid.');
      return;
    }
    const result = await completeTelegramLogin(code, ctx.from);
    if (result.ok) {
      const roleText = result.user.role === 'admin' ? 'админ' : 'практикант';
      await ctx.reply(`Готово ✅ Вы вошли как ${roleText}. Вернитесь на сайт — вход подтверждён.`);
    } else {
      await ctx.reply(result.reason);
    }
  });

  bot.catch((err) => {
    console.error('[telegram] bot error', err);
  });

  bot.launch({ dropPendingUpdates: true }).then(() => {
    console.log('[telegram] bot started with long polling');
  });

  process.once('SIGINT', () => bot.stop('SIGINT'));
  process.once('SIGTERM', () => bot.stop('SIGTERM'));
  return bot;
}

export function makeCodeHash(code) {
  return hashCode(code);
}
