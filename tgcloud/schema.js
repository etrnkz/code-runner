import { table, integer, text, index, sql } from 'sdk/db';

/**
 * Users table: profiles, default selected programming language, and usage metrics.
 */
export const users = table('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  tgId: integer('tg_id').unique().notNull(),
  firstName: text('first_name'),
  username: text('username'),
  defaultLanguage: text('default_language').default('python'),
  totalRuns: integer('total_runs').default(0),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
}, (t) => ({
  tgIdIdx: index('idx_interpreter_users_tg_id').on(t.tgId),
}));

/**
 * Executions table: logs code runs, exit codes, and output.
 */
export const executions = table('executions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userTgId: integer('user_tg_id').notNull(),
  language: text('language').notNull(),
  code: text('code').notNull(),
  output: text('output'),
  error: text('error'),
  exitCode: integer('exit_code').default(0),
  durationMs: integer('duration_ms').default(0),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
}, (t) => ({
  userExecIdx: index('idx_executions_user').on(t.userTgId),
}));
