import { api } from 'sdk';
import { db, eq, sql } from 'sdk/db';
import { users, executions } from '../schema.js';
import {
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

export default async function (message) {
  if (!message?.from?.id || !message?.chat?.id || typeof message.text !== 'string') return;

  const chatId = message.chat.id;
  const tgId = message.from.id;
  const rawText = message.text.trim();
  if (!rawText) return;

  const user = await getOrCreateUser(message.from);
  const activeLangKey = resolveLanguage(user?.defaultLanguage, 'python');
  const activeLang = getLanguageInfo(activeLangKey);

  const cmdMatch = rawText.match(/^\/([a-zA-Z0-9_]+)(?:@[a-zA-Z0-9_]+)?(?:\s+([\s\S]*))?$/);
  const cmdName = cmdMatch ? cmdMatch[1].toLowerCase() : null;

  if (cmdName === 'start') {
    const startMsg =
      `⚡ *Welcome to Code Interpreter Bot!*\n\n` +
      `Run code in 10 languages directly inside Telegram.\n\n` +
      `🎯 *Default Language:* ${activeLang.icon} *${activeLang.name}*\n\n` +
      `💻 *Quick Usage:*\n` +
      `• Send a code block:\n\`\`\`python\nprint(123)\n\`\`\`\n` +
      `• Use shortcuts: \`/py\`, \`/js\`, \`/ts\`, \`/cpp\`, \`/c\`, \`/rs\`, \`/go\`, \`/sh\`, \`/java\`, \`/php\`\n` +
      `• Or send raw code directly!`;

    await api.sendMessage({
      chat_id: chatId,
      text: startMsg,
      parse_mode: 'Markdown',
      reply_markup: buildLanguageKeyboard(DASHBOARD_EXTRA_ROWS),
    });
    return;
  }

  if (cmdName === 'help') {
    const helpMsg =
      `📖 *Code Interpreter Commands*\n\n` +
      `• /start - Main dashboard & language switch\n` +
      `• /lang - Set your default programming language\n` +
      `• /stats - Your total execution stats\n\n` +
      `🚀 *Direct Runner Shortcuts:*\n` +
      `• \`/py <code>\` · \`/js <code>\` · \`/ts <code>\` · \`/cpp <code>\` · \`/c <code>\`\n` +
      `• \`/rs <code>\` · \`/go <code>\` · \`/sh <code>\` · \`/java <code>\` · \`/php <code>\``;

    await api.sendMessage({ chat_id: chatId, text: helpMsg, parse_mode: 'Markdown' });
    return;
  }

  if (cmdName === 'lang') {
    await api.sendMessage({
      chat_id: chatId,
      text: `⚙️ *Select your default language:*\nCurrently: ${activeLang.icon} *${activeLang.name}*`,
      parse_mode: 'Markdown',
      reply_markup: buildLanguageKeyboard(),
    });
    return;
  }

  if (cmdName === 'stats') {
    const totalRuns = await db.$count(executions, eq(executions.userTgId, tgId));
    await api.sendMessage({
      chat_id: chatId,
      text:
        `📊 *Your Code Execution Stats*\n\n` +
        `👤 *User:* ${escapeMarkdown(user.firstName || 'Coder')}\n` +
        `🎯 *Default Language:* \`${escapeInlineCode(activeLangKey)}\`\n` +
        `⚡ *Total Executions:* ${totalRuns}`,
      parse_mode: 'Markdown',
    });
    return;
  }

  const RUNNER_CMDS = new Set([
    'py', 'python', 'python3', 'js', 'node', 'javascript',
    'ts', 'typescript', 'cpp', 'c', 'rs', 'rust',
    'go', 'golang', 'sh', 'bash', 'shell', 'java', 'php',
  ]);
  if (cmdName && !RUNNER_CMDS.has(cmdName)) {
    await api.sendMessage({
      chat_id: chatId,
      text: `Unknown command \`/${escapeMarkdown(cmdName)}\`. Try /help for available commands.`,
      parse_mode: 'Markdown',
    });
    return;
  }

  const { language: targetLang, code: codeToRun } = parseExecutionInput(rawText, user.defaultLanguage);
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
    const durationMs = Date.now() - startTime;

    await db
      .insert(executions)
      .values({
        userTgId: tgId,
        language: targetLang,
        code: codeToRun,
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

    await api.sendMessage({
      chat_id: chatId,
      text: formatExecutionReply(targetLang, res),
      parse_mode: 'Markdown',
    });
  } catch (err) {
    console.error('Execution Error:', err);
    await api.sendMessage({
      chat_id: chatId,
      text: `❌ *Execution Failed:*\n_${formatErrorText(err)}_`,
      parse_mode: 'Markdown',
    });
  }
}
