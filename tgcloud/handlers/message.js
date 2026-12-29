import { api } from 'sdk';
import { db, eq, sql } from 'sdk/db';
import { users, executions } from '../schema.js';
import {
  DASHBOARD_EXTRA_ROWS,
  LANGUAGE_KEYS,
  RUNNER_COMMANDS,
  buildLanguageKeyboard,
  escapeInlineCode,
  escapeMarkdown,
  executeCode,
  formatErrorText,
  formatExecutionReply,
  getLanguageInfo,
  parseExecutionInput,
  resolveLanguage,
} from '../lib/interpreter.js';

export async function getOrCreateUser(from) {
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

export async function recordExecution(tgId, language, code, res, durationMs) {
  await db
    .insert(executions)
    .values({
      userTgId: tgId,
      language,
      code,
      output: res.output || null,
      error: res.error || null,
      exitCode: res.exitCode,
      durationMs,
    })
    .run();
  await db
    .update(users)
    .set({ totalRuns: sql`total_runs + 1`, updatedAt: sql`(unixepoch())` })
    .where(eq(users.tgId, tgId))
    .run();
}

export default async function (message) {
  if (!message?.from?.id || !message?.chat?.id || typeof message.text !== 'string') return;

  const chatId = message.chat.id;
  const tgId = message.from.id;
  const rawText = message.text.trim();
  if (!rawText) return;

  const user = await getOrCreateUser(message.from);
  const activeLangKey = resolveLanguage(user?.defaultLanguage, 'python');
  const activeLang = getLanguageInfo(activeLangKey);

  const cmdMatch = rawText.match(/^\/([a-zA-Z0-9+#._-]+)(?:@[a-zA-Z0-9_]+)?(?:\s+([\s\S]*))?$/);
  const cmdName = cmdMatch ? cmdMatch[1].toLowerCase().replace(/[^a-z0-9+#.]/g, '') : null;

  if (cmdName === 'start') {
    await api.sendMessage({
      chat_id: chatId,
      text:
        `⚡ *Welcome to Code Interpreter Bot!*\n\n` +
        `Run code in ${LANGUAGE_KEYS.length} languages directly inside Telegram.\n\n` +
        `🎯 *Default:* ${activeLang.icon} *${activeLang.name}*\n\n` +
        `Send a fenced block, shortcut (\`/py\`, \`/js\`, \`/rs\`, \`/go\`, ...), or raw code.`,
      parse_mode: 'Markdown',
      reply_markup: buildLanguageKeyboard(DASHBOARD_EXTRA_ROWS, 0),
    });
    return;
  }

  if (cmdName === 'help') {
    await api.sendMessage({
      chat_id: chatId,
      text:
        `📖 *Commands*\n` +
        `• /start — Dashboard & language picker\n` +
        `• /lang — Browse all ${LANGUAGE_KEYS.length} languages\n` +
        `• /stats — Execution stats\n\n` +
        `🚀 *Shortcuts:* \`/py\`, \`/js\`, \`/ts\`, \`/cpp\`, \`/c\`, \`/cs\`, \`/java\`, \`/rs\`, \`/go\`, \`/kt\`, \`/swift\`, \`/php\`, \`/rb\`, \`/sh\`, \`/sql\`, \`/r\`, \`/lua\`, \`/pl\`, \`/scala\`, \`/hs\`, \`/ex\`, \`/erl\`, \`/clj\`, \`/fs\`, \`/ml\`, \`/groovy\`, \`/dart\`, \`/jl\`, \`/zig\`, \`/nim\`, \`/d\`, \`/pas\`, \`/f90\`, \`/cob\`, \`/cl\`, \`/scm\`, \`/pro\`, \`/m\`, \`/objc\`, \`/vb\`, \`/asm\`, \`/basic\`, \`/cr\`, \`/coffee\`, \`/rkt\`, \`/bf\``,
      parse_mode: 'Markdown',
    });
    return;
  }

  if (cmdName === 'lang') {
    await api.sendMessage({
      chat_id: chatId,
      text: `⚙️ *Select default language (${LANGUAGE_KEYS.length}):*\nActive: ${activeLang.icon} *${activeLang.name}*`,
      parse_mode: 'Markdown',
      reply_markup: buildLanguageKeyboard([], 0),
    });
    return;
  }

  if (cmdName === 'stats') {
    const totalRuns = await db.$count(executions, eq(executions.userTgId, tgId));
    await api.sendMessage({
      chat_id: chatId,
      text:
        `📊 *Execution Stats*\n\n` +
        `👤 *User:* ${escapeMarkdown(user?.firstName || 'Coder')}\n` +
        `🎯 *Default:* \`${escapeInlineCode(activeLangKey)}\`\n` +
        `⚡ *Total Runs:* ${totalRuns}`,
      parse_mode: 'Markdown',
    });
    return;
  }

  if (cmdName && !RUNNER_COMMANDS.has(cmdName)) {
    await api.sendMessage({
      chat_id: chatId,
      text: `Unknown command \`/${escapeInlineCode(cmdName)}\`. Try /help.`,
      parse_mode: 'Markdown',
    });
    return;
  }

  const { language: targetLang, code: codeToRun } = parseExecutionInput(rawText, activeLangKey);
  if (!codeToRun) {
    const hint = cmdName
      ? `Send code after \`/${escapeInlineCode(cmdName)}\`, e.g. \`/${escapeInlineCode(cmdName)} <code>\`.`
      : 'Send a code snippet to execute!';
    await api.sendMessage({ chat_id: chatId, text: hint, parse_mode: 'Markdown' });
    return;
  }

  await api.sendChatAction({ chat_id: chatId, action: 'typing' });
  const startTime = Date.now();
  try {
    const res = await executeCode(targetLang, codeToRun);
    await recordExecution(tgId, targetLang, codeToRun, res, Date.now() - startTime);
    await api.sendMessage({
      chat_id: chatId,
      text: formatExecutionReply(targetLang, res),
      parse_mode: 'Markdown',
    });
  } catch (err) {
    await api.sendMessage({
      chat_id: chatId,
      text: `❌ *Execution Failed:*\n_${formatErrorText(err)}_`,
      parse_mode: 'Markdown',
    });
  }
}
