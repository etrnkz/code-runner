import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

const mockFetchSource = `
export async function fetch(url, opts) {
  return globalThis.__mockFetch(url, opts);
}
`;

register(
  'data:text/javascript;base64,' +
    Buffer.from(`
export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'sdk/fetch') {
    return { url: 'data:text/javascript;base64,${Buffer.from(mockFetchSource).toString('base64')}', shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
`).toString('base64')
);

const {
  LANGUAGES,
  LANGUAGE_KEYS,
  MAX_OUTPUT_LENGTH,
  MAX_TELEGRAM_MESSAGE,
  TOTAL_LANG_PAGES,
  buildLanguageKeyboard,
  escapeCodeBlock,
  escapeMarkdown,
  executeCode,
  formatExecutionReply,
  parseExecutionInput,
  resolveLanguage,
} = await import('../tgcloud/lib/interpreter.js');

test('catalog includes 40+ languages and resolves aliases safely', () => {
  assert.ok(LANGUAGE_KEYS.length >= 40);
  assert.equal(resolveLanguage('py'), 'python');
  assert.equal(resolveLanguage('c#'), 'csharp');
  assert.equal(resolveLanguage('kt'), 'kotlin');
  assert.equal(resolveLanguage('zig'), 'zig');
  assert.equal(resolveLanguage('jl'), 'julia');
  assert.equal(resolveLanguage('bf'), 'brainfuck');
  assert.equal(resolveLanguage('nasm'), 'asm');
  assert.equal(resolveLanguage('vb.net'), 'vbnet');
  assert.equal(resolveLanguage('unknown', 'rust'), 'rust');
  assert.equal(resolveLanguage('constructor'), 'python');
  assert.equal(resolveLanguage('__proto__'), 'python');
});

test('parseExecutionInput handles prefixes, @bot, fences, and fallback', () => {
  assert.deepEqual(parseExecutionInput('/rs fn main() {}'), { language: 'rust', code: 'fn main() {}' });
  assert.deepEqual(parseExecutionInput('/py@mybot print(1)'), { language: 'python', code: 'print(1)' });
  assert.deepEqual(parseExecutionInput('/zig'), { language: 'zig', code: '' });
  assert.deepEqual(parseExecutionInput('```python\nprint("```")\n```'), { language: 'python', code: 'print("```")' });
  assert.deepEqual(parseExecutionInput('```unknown\n1\n```', 'go'), { language: 'go', code: '1' });
});

test('buildLanguageKeyboard paginates all languages', () => {
  assert.ok(TOTAL_LANG_PAGES > 1);
  const p0 = buildLanguageKeyboard([], 0);
  const pLast = buildLanguageKeyboard([], TOTAL_LANG_PAGES - 1);
  assert.ok(p0.inline_keyboard.flat().some((b) => b.callback_data === 'lang_page:1'));
  assert.ok(pLast.inline_keyboard.flat().some((b) => b.callback_data === `lang_page:${TOTAL_LANG_PAGES - 2}`));
  assert.ok(LANGUAGES.zig && LANGUAGES.brainfuck && LANGUAGES.cobol);
});

test('escaping and 4096-char budget keep balanced fences', () => {
  assert.equal(escapeMarkdown('a_b *c* [d] `e` \\f'), 'a\\_b \\*c\\* \\[d\\] \\`e\\` \\\\f');
  assert.equal(escapeCodeBlock('hello`'), "hello'");
  assert.ok(escapeCodeBlock('x'.repeat(MAX_OUTPUT_LENGTH + 50)).endsWith('... (truncated)'));
  const huge = formatExecutionReply('python', {
    output: 'a'.repeat(5000),
    error: 'b'.repeat(5000),
    time: '0.1`s',
    memory: '12`MB',
    exitCode: 1,
  });
  assert.ok(huge.length <= MAX_TELEGRAM_MESSAGE);
  assert.equal((huge.match(/```/g) || []).length, 4);
  assert.ok(huge.endsWith('```'));
});

test('executeCode routes across engines and fails over cleanly', async () => {
  await assert.rejects(() => executeCode('python', '  '), /Source code is required/);
  globalThis.__mockFetch = async (url) => {
    if (url.includes('codapi')) return { ok: false, status: 503 };
    if (url.includes('wandbox')) {
      return { ok: true, json: async () => ({ status: 'err', program_output: '', program_error: 'boom' }) };
    }
    return { ok: false, status: 502 };
  };
  const res = await executeCode('python', 'print(1)');
  assert.equal(res.engine, 'Wandbox');
  assert.equal(res.exitCode, 1);

  globalThis.__mockFetch = async () => ({ ok: true, json: async () => [] });
  await assert.rejects(
    () => executeCode('python', 'print(1)'),
    /All engines failed.*codapi:.*wandbox:.*judge0:/
  );
});
