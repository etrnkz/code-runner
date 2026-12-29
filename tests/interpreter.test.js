import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

const mockFetchSource = `
export async function fetch(url, opts) {
  return globalThis.__mockFetch(url, opts);
}
`;

register(
  'data:text/javascript,' +
    encodeURIComponent(`
export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'sdk/fetch') {
    return { url: 'data:text/javascript,${encodeURIComponent(mockFetchSource)}', shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
`)
);

const {
  LANGUAGES,
  MAX_OUTPUT_LENGTH,
  MAX_TELEGRAM_MESSAGE,
  buildLanguageKeyboard,
  escapeCodeBlock,
  escapeMarkdown,
  executeCode,
  formatExecutionReply,
  parseExecutionInput,
  resolveLanguage,
} = await import('../tgcloud/lib/interpreter.js');

test('resolveLanguage handles aliases, prototype keys, and fallback', () => {
  assert.equal(resolveLanguage('py'), 'python');
  assert.equal(resolveLanguage('Python3'), 'python');
  assert.equal(resolveLanguage('node'), 'javascript');
  assert.equal(resolveLanguage('c++'), 'cpp');
  assert.equal(resolveLanguage('rs'), 'rust');
  assert.equal(resolveLanguage('sh'), 'bash');
  assert.equal(resolveLanguage('unknown'), 'python');
  assert.equal(resolveLanguage('unknown', 'rust'), 'rust');
  assert.equal(resolveLanguage('constructor'), 'python');
  assert.equal(resolveLanguage('__proto__'), 'python');
  assert.equal(resolveLanguage('toString'), 'python');
  assert.equal(resolveLanguage(null), 'python');
});

test('parseExecutionInput parses prefixes, @bot, fenced blocks, and raw code', () => {
  assert.deepEqual(parseExecutionInput('/rs fn main() {}'), {
    language: 'rust',
    code: 'fn main() {}',
  });
  assert.deepEqual(parseExecutionInput('/py@mybot print(1)'), {
    language: 'python',
    code: 'print(1)',
  });
  assert.deepEqual(parseExecutionInput('/cpp'), { language: 'cpp', code: '' });
  assert.deepEqual(parseExecutionInput('hi\r\n```go\r\npackage main\r\n```'), {
    language: 'go',
    code: 'package main',
  });
  assert.deepEqual(parseExecutionInput('```python\nprint("```")\nprint(2)\n```'), {
    language: 'python',
    code: 'print("```")\nprint(2)',
  });
  assert.deepEqual(parseExecutionInput('```ruby\nputs 1\n```', 'rust'), {
    language: 'rust',
    code: 'puts 1',
  });
  assert.deepEqual(parseExecutionInput('print(1)', 'python'), {
    language: 'python',
    code: 'print(1)',
  });
  assert.deepEqual(parseExecutionInput('   '), { language: 'python', code: '' });
});

test('escapeMarkdown and escapeCodeBlock protect Telegram formatting', () => {
  assert.equal(escapeMarkdown('user_name *hi* [x] `y` \\z'), 'user\\_name \\*hi\\* \\[x\\] \\`y\\` \\\\z');
  assert.equal(escapeCodeBlock('const s = `hi`;'), 'const s = `hi`;');
  assert.equal(escapeCodeBlock('a```b'), "a'''b");
  const long = 'x'.repeat(MAX_OUTPUT_LENGTH + 50);
  const clipped = escapeCodeBlock(long);
  assert.ok(clipped.endsWith('... (truncated)'));
});

test('buildLanguageKeyboard includes all 10 languages plus extra rows', () => {
  const kb = buildLanguageKeyboard([[{ text: 'Stats', callback_data: 'action:stats' }]]);
  assert.equal(kb.inline_keyboard.length, 4);
  const callbacks = kb.inline_keyboard.flat().map((b) => b.callback_data);
  assert.ok(callbacks.includes('set_lang:c'));
  assert.equal(Object.keys(LANGUAGES).length, 10);
});

test('formatExecutionReply stays under Telegram 4096-char limit', () => {
  const out = formatExecutionReply('python', { output: '42', error: '', exitCode: 0, time: '0.01s', memory: '1 MB' });
  assert.match(out, /Python Execution/);
  assert.match(out, /42/);
  const huge = formatExecutionReply('python', {
    output: 'a'.repeat(5000),
    error: 'b'.repeat(5000),
    exitCode: 1,
  });
  assert.ok(huge.length <= MAX_TELEGRAM_MESSAGE);
  const empty = formatExecutionReply('go', { output: '', error: '', exitCode: 0 });
  assert.match(empty, /exit code 0/);
});

test('executeCode rejects blank code', async () => {
  await assert.rejects(() => executeCode('python', '   '), /Source code is required/);
});

test('executeCode fails over from Judge0 to Wandbox and handles NaN status', async () => {
  const calls = [];
  globalThis.__mockFetch = async (url) => {
    calls.push(url);
    if (url.includes('judge0')) {
      return { ok: false, status: 503 };
    }
    return {
      ok: true,
      json: async () => ({ status: 'err', program_output: '', program_error: 'boom' }),
    };
  };

  const res = await executeCode('python', 'print(1)');
  assert.equal(calls.length, 2);
  assert.equal(res.engine, 'Wandbox');
  assert.equal(res.success, false);
  assert.equal(res.exitCode, 1);
  assert.equal(res.error, 'boom');
});

test('formatExecutionReply keeps balanced fences on huge dual output', () => {
  const huge = formatExecutionReply('python', {
    output: 'a'.repeat(5000),
    error: 'b'.repeat(5000),
    time: '0.1`s',
    memory: '12`MB',
    exitCode: 1,
  });
  assert.ok(huge.length <= MAX_TELEGRAM_MESSAGE);
  const fences = huge.match(/```/g) || [];
  assert.equal(fences.length, 4);
  assert.ok(huge.endsWith('```'));
});

test('escapeCodeBlock neutralizes trailing backtick and rejects array JSON', async () => {
  assert.equal(escapeCodeBlock('hello`'), "hello'");
  globalThis.__mf = undefined;
  globalThis.__mockFetch = async () => ({ ok: true, json: async () => [] });
  await assert.rejects(() => executeCode('python', 'print(1)'), /All engines failed.*judge0:.*wandbox:/);
  await assert.rejects(
    () => executeCode('typescript', 'const x: number = 1;', '', 'jdoodle'),
    /does not support TypeScript/
  );
});
