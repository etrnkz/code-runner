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
  buildLanguageKeyboard,
  escapeCodeBlock,
  escapeMarkdown,
  executeCode,
  formatExecutionReply,
  parseExecutionInput,
  resolveLanguage,
} = await import('../tgcloud/lib/interpreter.js');

test('resolveLanguage handles aliases and unknown input', () => {
  assert.equal(resolveLanguage('py'), 'python');
  assert.equal(resolveLanguage('Python3'), 'python');
  assert.equal(resolveLanguage('node'), 'javascript');
  assert.equal(resolveLanguage('c++'), 'cpp');
  assert.equal(resolveLanguage('rs'), 'rust');
  assert.equal(resolveLanguage('sh'), 'bash');
  assert.equal(resolveLanguage('unknown'), 'python');
  assert.equal(resolveLanguage(null), 'python');
});

test('parseExecutionInput parses prefixes, fenced blocks, and raw code', () => {
  assert.deepEqual(parseExecutionInput('/rs fn main() {}'), {
    language: 'rust',
    code: 'fn main() {}',
  });
  assert.deepEqual(parseExecutionInput('/cpp'), { language: 'cpp', code: '' });
  assert.deepEqual(parseExecutionInput('hi\r\n```go\r\npackage main\r\n```'), {
    language: 'go',
    code: 'package main',
  });
  assert.deepEqual(parseExecutionInput('print(1)', 'python'), {
    language: 'python',
    code: 'print(1)',
  });
  assert.deepEqual(parseExecutionInput('   '), { language: 'python', code: '' });
});

test('escapeMarkdown and escapeCodeBlock protect Telegram formatting', () => {
  assert.equal(escapeMarkdown('user_name *hi* [x] `y`'), 'user\\_name \\*hi\\* \\[x\\] \\`y\\`');
  assert.equal(escapeCodeBlock('a`b'), "a'b");
  const long = 'x'.repeat(MAX_OUTPUT_LENGTH + 50);
  const clipped = escapeCodeBlock(long);
  assert.ok(clipped.endsWith('... (truncated)'));
});

test('buildLanguageKeyboard includes 9 languages plus extra rows', () => {
  const kb = buildLanguageKeyboard([[{ text: 'Stats', callback_data: 'action:stats' }]]);
  assert.equal(kb.inline_keyboard.length, 4);
  assert.equal(kb.inline_keyboard[0].length, 3);
  assert.equal(Object.keys(LANGUAGES).length, 10);
});

test('formatExecutionReply formats stdout, stderr, and empty output', () => {
  const out = formatExecutionReply('python', { output: '42', error: '', exitCode: 0, time: '0.01s', memory: '1 MB' });
  assert.match(out, /Python Execution/);
  assert.match(out, /42/);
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
