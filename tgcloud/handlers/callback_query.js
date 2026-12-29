import { api } from 'sdk';
import { db, eq, sql } from 'sdk/db';
import { users, executions } from '../schema.js';
import {
  LANGUAGES,
  MAX_TELEGRAM_MESSAGE,
  buildLanguageKeyboard,
  escapeCodeBlock,
  escapeInlineCode,
  escapeMarkdown,
  executeCode,
  formatErrorText,
  formatExecutionReply,
  getLanguageInfo,
  resolveLanguage,
} from '../lib/interpreter.js';

const DASHBOARD_EXTRA_ROWS = [
  [
    { text: '🚀 Run Quick Sample', callback_data: 'action:run_sample' },
    { text: '📊 My Stats', callback_data: 'action:stats' },
  ],
];

async function getOrCreateUser(from) {
  let user = await db.select().from(users).where(eq(users.tgId, from.id)).get();
  if (!user) {
    try {
      const inserted = await db
        .insert(users)
        .values({
          tgId: from.id,
          firstName: from.first_name || 'Coder',
          username: from.username || null,
          defaultLanguage: 'python',
        })
        .returning()
        .run();
      user = inserted[0];
    } catch {
      user = await db.select().from(users).where(eq(users.tgId, from.id)).get();
    }
  }
  return user;
}

export default async function (callbackQuery) {
  if (!callbackQuery?.data || !callbackQuery?.from?.id) return;

  const data = callbackQuery.data;
  const tgId = callbackQuery.from.id;
  const chatId = callbackQuery.message?.chat?.id;
  const messageId = callbackQuery.message?.message_id;

  if (data.startsWith('set_lang:')) {
    const requested = data.slice('set_lang:'.length);
    if (!Object.hasOwn(LANGUAGES, requested)) {
      await api.answerCallbackQuery({
        callback_query_id: callbackQuery.id,
        text: `Unknown language: ${requested}`,
        show_alert: true,
      });
      return;
    }
    const langKey = requested;
    const langInfo = LANGUAGES[langKey];

    await getOrCreateUser(callbackQuery.from);
    await db
      .update(users)
      .set({ defaultLanguage: langKey, updatedAt: sql`(unixepoch())` })
      .where(eq(users.tgId, tgId))
      .run();

    await api.answerCallbackQuery({
      callback_query_id: callbackQuery.id,
      text: `Default language set to ${langInfo.name} ${langInfo.icon}!`,
    });

    if (chatId && messageId) {
      await api.editMessageText({
        chat_id: chatId,
        message_id: messageId,
        text: `✅ *Default Language Updated!*\nNow active: ${langInfo.icon} *${langInfo.name}*\n\nSend any code or run a quick sample below:`,
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [
            [
              { text: `🚀 Run ${langInfo.name} Sample`, callback_data: `run_sample:${langKey}` },
              { text: '⚙️ Change Language', callback_data: 'action:menu_lang' },
            ],
          ],
        },
      });
    }
    return;
  }

  if (data === 'action:run_sample' || data.startsWith('run_sample:')) {
    let langKey;
    if (data.startsWith('run_sample:')) {
      const requested = data.slice('run_sample:'.length);
      if (!Object.hasOwn(LANGUAGES, requested)) {
        await api.answerCallbackQuery({
          callback_query_id: callbackQuery.id,
          text: `Unknown language: ${requested}`,
          show_alert: true,
        });
        return;
      }
      langKey = requested;
    } else {
      const user = await getOrCreateUser(callbackQuery.from);
      langKey = resolveLanguage(user?.defaultLanguage, 'python');
    }

    const langInfo = getLanguageInfo(langKey);
    await api.answerCallbackQuery({
      callback_query_id: callbackQuery.id,
      text: `Executing ${langInfo.name} sample... ⏳`,
    });

    if (chatId) {
      await api.sendChatAction({ chat_id: chatId, action: 'typing' });
      const startTime = Date.now();
      try {
        const res = await executeCode(langKey, langInfo.sample);
        const durationMs = Date.now() - startTime;
        await getOrCreateUser(callbackQuery.from);
        await db
          .insert(executions)
          .values({
            userTgId: tgId,
            language: langKey,
            code: langInfo.sample,
            output: res.output || null,
            error: res.error || null,
            exitCode: res.exitCode,
            durationMs,
          })
          .run();
        await db
          .update(users)
          .set({
            totalRuns: sql`total_runs + 1`,
            updatedAt: sql`(unixepoch())`,
          })
          .where(eq(users.tgId, tgId))
          .run();

        const codeSection = `\n\n*Code:*\n\`\`\`${langKey}\n${escapeCodeBlock(langInfo.sample, 500)}\n\`\`\``;
        const body = formatExecutionReply(langKey, res, 'Sample');
        const reply = body.length + codeSection.length <= MAX_TELEGRAM_MESSAGE ? body + codeSection : body;
        await api.sendMessage({ chat_id: chatId, text: reply, parse_mode: 'Markdown' });
      } catch (err) {
        await api.sendMessage({
          chat_id: chatId,
          text: `❌ Sample execution error: ${formatErrorText(err)}`,
          parse_mode: 'Markdown',
        });
      }
    }
    return;
  }

  if (data === 'action:menu_lang') {
    const user = await getOrCreateUser(callbackQuery.from);
    const currentLang = getLanguageInfo(user?.defaultLanguage);
    await api.answerCallbackQuery({ callback_query_id: callbackQuery.id });

    if (chatId && messageId) {
      await api.editMessageText({
        chat_id: chatId,
        message_id: messageId,
        text: `⚙️ *Select your default language:*\nCurrently active: ${currentLang.icon} *${currentLang.name}*`,
        parse_mode: 'Markdown',
        reply_markup: buildLanguageKeyboard([
          [{ text: '🔙 Back to Dashboard', callback_data: 'action:back_start' }],
        ]),
      });
    }
    return;
  }

  if (data === 'action:stats') {
    const user = await getOrCreateUser(callbackQuery.from);
    const count = await db.$count(executions, eq(executions.userTgId, tgId));
    await api.answerCallbackQuery({ callback_query_id: callbackQuery.id });

    if (chatId && messageId) {
      await api.editMessageText({
        chat_id: chatId,
        message_id: messageId,
        text:
          `📊 *Your Code Execution Stats*\n\n` +
          `👤 *User:* ${escapeMarkdown(user?.firstName || 'Coder')}\n` +
          `🎯 *Default Language:* \`${escapeInlineCode(resolveLanguage(user?.defaultLanguage, 'python'))}\`\n` +
          `⚡ *Total Executions:* ${count}`,
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [[{ text: '🔙 Back to Dashboard', callback_data: 'action:back_start' }]],
        },
      });
    }
    return;
  }

  if (data === 'action:back_start') {
    const user = await getOrCreateUser(callbackQuery.from);
    const activeLang = getLanguageInfo(user?.defaultLanguage);
    await api.answerCallbackQuery({ callback_query_id: callbackQuery.id });

    if (chatId && messageId) {
      await api.editMessageText({
        chat_id: chatId,
        message_id: messageId,
        text:
          `⚡ *Welcome to Code Interpreter Bot!*\n\n` +
          `Run code in 10 languages directly inside Telegram.\n\n` +
          `🎯 *Default Language:* ${activeLang.icon} *${activeLang.name}*`,
        parse_mode: 'Markdown',
        reply_markup: buildLanguageKeyboard(DASHBOARD_EXTRA_ROWS),
      });
    }
    return;
  }

  await api.answerCallbackQuery({ callback_query_id: callbackQuery.id });
}
