import { api } from 'sdk';
import { db, eq, sql } from 'sdk/db';
import { users, executions } from '../schema.js';
import {
  DASHBOARD_EXTRA_ROWS,
  LANGUAGES,
  LANGUAGE_KEYS,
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
import { getOrCreateUser, recordExecution } from './message.js';

const BACK_ROW = [[{ text: '🔙 Back to Dashboard', callback_data: 'action:back_start' }]];

export default async function (callbackQuery) {
  if (!callbackQuery?.data || !callbackQuery?.from?.id) return;

  const data = callbackQuery.data;
  const tgId = callbackQuery.from.id;
  const chatId = callbackQuery.message?.chat?.id;
  const messageId = callbackQuery.message?.message_id;

  if (data === 'noop') {
    await api.answerCallbackQuery({ callback_query_id: callbackQuery.id });
    return;
  }

  if (data.startsWith('lang_page:')) {
    const page = Number.parseInt(data.slice('lang_page:'.length), 10) || 0;
    const user = await getOrCreateUser(callbackQuery.from);
    const activeLang = getLanguageInfo(user?.defaultLanguage);
    await api.answerCallbackQuery({ callback_query_id: callbackQuery.id });
    if (chatId && messageId) {
      await api.editMessageText({
        chat_id: chatId,
        message_id: messageId,
        text: `⚙️ *Select default language (${LANGUAGE_KEYS.length}):*\nActive: ${activeLang.icon} *${activeLang.name}*`,
        parse_mode: 'Markdown',
        reply_markup: buildLanguageKeyboard(BACK_ROW, page),
      });
    }
    return;
  }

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
    const langInfo = LANGUAGES[requested];
    await getOrCreateUser(callbackQuery.from);
    await db
      .update(users)
      .set({ defaultLanguage: requested, updatedAt: sql`(unixepoch())` })
      .where(eq(users.tgId, tgId))
      .run();

    await api.answerCallbackQuery({
      callback_query_id: callbackQuery.id,
      text: `Default set to ${langInfo.name} ${langInfo.icon}`,
    });

    if (chatId && messageId) {
      await api.editMessageText({
        chat_id: chatId,
        message_id: messageId,
        text: `✅ *Default Updated:* ${langInfo.icon} *${langInfo.name}*`,
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [
            [
              { text: `🚀 Run ${langInfo.name} Sample`, callback_data: `run_sample:${requested}` },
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
      text: `Running ${langInfo.name} sample...`,
    });

    if (chatId) {
      await api.sendChatAction({ chat_id: chatId, action: 'typing' });
      const startTime = Date.now();
      try {
        const res = await executeCode(langKey, langInfo.sample);
        await getOrCreateUser(callbackQuery.from);
        await recordExecution(tgId, langKey, langInfo.sample, res, Date.now() - startTime);
        const codeSection = `\n\n*Code:*\n\`\`\`${langKey}\n${escapeCodeBlock(langInfo.sample, 500)}\n\`\`\``;
        const body = formatExecutionReply(langKey, res, 'Sample');
        const reply = body.length + codeSection.length <= MAX_TELEGRAM_MESSAGE ? body + codeSection : body;
        await api.sendMessage({ chat_id: chatId, text: reply, parse_mode: 'Markdown' });
      } catch (err) {
        await api.sendMessage({
          chat_id: chatId,
          text: `❌ Sample error: ${formatErrorText(err)}`,
          parse_mode: 'Markdown',
        });
      }
    }
    return;
  }

  if (data === 'action:menu_lang') {
    const user = await getOrCreateUser(callbackQuery.from);
    const activeLang = getLanguageInfo(user?.defaultLanguage);
    await api.answerCallbackQuery({ callback_query_id: callbackQuery.id });
    if (chatId && messageId) {
      await api.editMessageText({
        chat_id: chatId,
        message_id: messageId,
        text: `⚙️ *Select default language (${LANGUAGE_KEYS.length}):*\nActive: ${activeLang.icon} *${activeLang.name}*`,
        parse_mode: 'Markdown',
        reply_markup: buildLanguageKeyboard(BACK_ROW, 0),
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
          `📊 *Execution Stats*\n\n` +
          `👤 *User:* ${escapeMarkdown(user?.firstName || 'Coder')}\n` +
          `🎯 *Default:* \`${escapeInlineCode(resolveLanguage(user?.defaultLanguage, 'python'))}\`\n` +
          `⚡ *Total Runs:* ${count}`,
        parse_mode: 'Markdown',
        reply_markup: { inline_keyboard: BACK_ROW },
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
          `Run code in ${LANGUAGE_KEYS.length} languages directly inside Telegram.\n\n` +
          `🎯 *Default:* ${activeLang.icon} *${activeLang.name}*`,
        parse_mode: 'Markdown',
        reply_markup: buildLanguageKeyboard(DASHBOARD_EXTRA_ROWS, 0),
      });
    }
    return;
  }

  await api.answerCallbackQuery({ callback_query_id: callbackQuery.id });
}
