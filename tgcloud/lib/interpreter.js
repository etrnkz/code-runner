import { fetch } from 'sdk/fetch';

export const PROVIDERS = ['auto', 'judge0', 'wandbox', 'jdoodle'];
export const MAX_OUTPUT_LENGTH = 3500;
export const MAX_TELEGRAM_MESSAGE = 4000;
export const ENGINE_TIMEOUT_MS = 15_000;

export const LANGUAGES = {
  python: {
    name: 'Python',
    icon: '🐍',
    judge0Id: 71,
    wandbox: 'cpython-3.12.7',
    jdoodle: 'python3',
    jdoodleVersion: '4',
    sample: 'print("Hello from Python!")\nprint([x**2 for x in range(5)])',
  },
  javascript: {
    name: 'JavaScript',
    icon: '🟡',
    judge0Id: 63,
    wandbox: 'nodejs-20.17.0',
    jdoodle: 'nodejs',
    jdoodleVersion: '4',
    sample: 'console.log("Hello from Node.js!");\nconsole.log([1,2,3].map(x => x*10));',
  },
  typescript: {
    name: 'TypeScript',
    icon: '🔷',
    judge0Id: 74,
    wandbox: 'typescript-5.6.2',
    jdoodle: 'nodejs',
    jdoodleVersion: '4',
    sample: 'const greet = (name: string): string => `Hello, ${name}!`;\nconsole.log(greet("TypeScript"));',
  },
  cpp: {
    name: 'C++',
    icon: '⚡',
    judge0Id: 54,
    wandbox: 'gcc-head',
    jdoodle: 'cpp17',
    jdoodleVersion: '1',
    sample: '#include <iostream>\nint main() {\n  std::cout << "Hello from C++!" << std::endl;\n  return 0;\n}',
  },
  c: {
    name: 'C',
    icon: '⚙️',
    judge0Id: 50,
    wandbox: 'gcc-head-c',
    jdoodle: 'c',
    jdoodleVersion: '5',
    sample: '#include <stdio.h>\nint main() {\n  printf("Hello from C!\\n");\n  return 0;\n}',
  },
  rust: {
    name: 'Rust',
    icon: '🦀',
    judge0Id: 73,
    wandbox: 'rust-1.82.0',
    jdoodle: 'rust',
    jdoodleVersion: '4',
    sample: 'fn main() {\n  println!("Hello from Rust!");\n  let sum: i32 = (1..=10).sum();\n  println!("Sum 1..10 = {}", sum);\n}',
  },
  go: {
    name: 'Go',
    icon: '🔵',
    judge0Id: 60,
    wandbox: 'go-1.23.2',
    jdoodle: 'go',
    jdoodleVersion: '4',
    sample: 'package main\nimport "fmt"\nfunc main() {\n  fmt.Println("Hello from Go!")\n}',
  },
  bash: {
    name: 'Bash',
    icon: '🐚',
    judge0Id: 46,
    wandbox: 'bash',
    jdoodle: 'bash',
    jdoodleVersion: '4',
    sample: 'echo "Hello from Bash!"\nuname -a',
  },
  java: {
    name: 'Java',
    icon: '☕',
    judge0Id: 62,
    wandbox: 'openjdk-jdk-22+36',
    jdoodle: 'java',
    jdoodleVersion: '4',
    sample: 'public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello from Java!");\n  }\n}',
  },
  php: {
    name: 'PHP',
    icon: '🐘',
    judge0Id: 68,
    wandbox: 'php-8.3.12',
    jdoodle: 'php',
    jdoodleVersion: '4',
    sample: '<?php\necho "Hello from PHP!\\n";\nprint_r(["status" => "active", "code" => 200]);',
  },
};

const LANG_ALIASES = Object.assign(Object.create(null), {
  py: 'python',
  python: 'python',
  python3: 'python',
  js: 'javascript',
  javascript: 'javascript',
  node: 'javascript',
  ts: 'typescript',
  typescript: 'typescript',
  cpp: 'cpp',
  'c++': 'cpp',
  c: 'c',
  rs: 'rust',
  rust: 'rust',
  go: 'go',
  golang: 'go',
  sh: 'bash',
  bash: 'bash',
  shell: 'bash',
  java: 'java',
  php: 'php',
});

export function resolveLanguage(input, fallback = 'python') {
  const safeFallback = Object.hasOwn(LANGUAGES, fallback) ? fallback : 'python';
  if (typeof input !== 'string' || !input.trim()) return safeFallback;
  const clean = input.toLowerCase().replace(/[^a-z0-9+#]/g, '');
  return Object.hasOwn(LANG_ALIASES, clean) ? LANG_ALIASES[clean] : safeFallback;
}

export function getLanguageInfo(langKey) {
  return (typeof langKey === 'string' && Object.hasOwn(LANGUAGES, langKey) && LANGUAGES[langKey]) || LANGUAGES.python;
}

export function escapeMarkdown(text) {
  return String(text ?? '').replace(/([\\_*`[\]])/g, '\\$1');
}

export function escapeInlineCode(text, maxLen = 40) {
  const str = String(text ?? '').replace(/`/g, "'");
  return str.length <= maxLen ? str : str.slice(0, maxLen);
}

export function escapeCodeBlock(text, maxLen = MAX_OUTPUT_LENGTH) {
  let str = String(text ?? '').replace(/```/g, "'''");
  if (str.length > maxLen) {
    const suffix = '\n... (truncated)';
    str = `${str.slice(0, Math.max(0, maxLen - suffix.length))}${suffix}`;
  }
  return str.replace(/`$/, "'");
}

export function formatErrorText(err, maxLen = 1000) {
  const raw = String(err?.message || err || 'Unknown error');
  const clipped = raw.length <= maxLen ? raw : `${raw.slice(0, maxLen)}...`;
  return escapeMarkdown(clipped);
}

export function buildLanguageKeyboard(extraRows = []) {
  return {
    inline_keyboard: [
      [
        { text: '🐍 Python', callback_data: 'set_lang:python' },
        { text: '🟡 JavaScript', callback_data: 'set_lang:javascript' },
        { text: '🔷 TypeScript', callback_data: 'set_lang:typescript' },
      ],
      [
        { text: '🦀 Rust', callback_data: 'set_lang:rust' },
        { text: '🔵 Go', callback_data: 'set_lang:go' },
        { text: '⚡ C++', callback_data: 'set_lang:cpp' },
      ],
      [
        { text: '⚙️ C', callback_data: 'set_lang:c' },
        { text: '🐚 Bash', callback_data: 'set_lang:bash' },
        { text: '☕ Java', callback_data: 'set_lang:java' },
        { text: '🐘 PHP', callback_data: 'set_lang:php' },
      ],
      ...extraRows,
    ],
  };
}

export function parseExecutionInput(rawText, defaultLanguage = 'python') {
  const safeDefault = resolveLanguage(defaultLanguage, 'python');
  const text = typeof rawText === 'string' ? rawText.trim() : '';
  if (!text) return { language: safeDefault, code: '' };

  const prefixMatch = text.match(
    /^\/(py|python|python3|js|node|javascript|ts|typescript|cpp|c\+\+|c|rs|rust|go|golang|sh|bash|shell|java|php)(?:@[a-zA-Z0-9_]+)?(?:\s+([\s\S]+))?$/i
  );
  if (prefixMatch) {
    return {
      language: resolveLanguage(prefixMatch[1], safeDefault),
      code: (prefixMatch[2] || '').trim(),
    };
  }

  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blockMatch = normalized.match(/^[ \t]*```([a-zA-Z0-9+#]*)[ \t]*\n([\s\S]*?)^[ \t]*```[ \t]*$/m);
  if (blockMatch) {
    return {
      language: blockMatch[1] ? resolveLanguage(blockMatch[1], safeDefault) : safeDefault,
      code: blockMatch[2].trim(),
    };
  }

  return { language: safeDefault, code: text };
}

export function formatExecutionReply(langKey, res, titlePrefix = '') {
  const langInfo = getLanguageInfo(langKey);
  const heading = titlePrefix ? `${titlePrefix} ${langInfo.name}` : `${langInfo.name} Execution`;
  let header = `*${langInfo.icon} ${heading}*\n`;
  if (res.time !== null && res.time !== undefined && res.time !== '') {
    header += `⏱️ *Time:* \`${escapeInlineCode(res.time)}\` | 💾 *Mem:* \`${escapeInlineCode(res.memory || 'N/A')}\`\n`;
  }

  const hasOut = Boolean(res.output);
  const hasErr = Boolean(res.error);
  if (!hasOut && !hasErr) {
    return `${header}\n_Process finished with exit code ${res.exitCode} (No output)._`;
  }

  const outWrapper = '\n*Stdout:*\n```\n\n```';
  const errWrapper = '\n*Stderr / Compile Info:*\n```\n\n```';
  const overhead = (hasOut ? outWrapper.length : 0) + (hasErr ? errWrapper.length : 0);
  const budget = Math.max(40, MAX_TELEGRAM_MESSAGE - header.length - overhead);
  const eachCap = hasOut && hasErr ? Math.floor(budget / 2) : budget;

  const sections = [];
  if (hasOut) {
    sections.push(`\n*Stdout:*\n\`\`\`\n${escapeCodeBlock(res.output, eachCap)}\n\`\`\``);
  }
  if (hasErr) {
    sections.push(`\n*Stderr / Compile Info:*\n\`\`\`\n${escapeCodeBlock(res.error, eachCap)}\n\`\`\``);
  }
  return header + sections.join('');
}

function fetchOptions(extra) {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return { ...extra, signal: AbortSignal.timeout(ENGINE_TIMEOUT_MS) };
  }
  return extra;
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function runJudge0(langMeta, code, stdin) {
  const res = await fetch(
    'https://ce.judge0.com/submissions?wait=true',
    fetchOptions({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source_code: code,
        language_id: langMeta.judge0Id,
        stdin: stdin || undefined,
      }),
    })
  );

  if (!res.ok) throw new Error(`Judge0 HTTP ${res.status}`);
  const data = await res.json();
  if (!isPlainObject(data)) throw new Error('Judge0 returned invalid response');
  const stdout = typeof data.stdout === 'string' ? data.stdout : '';
  const isSuccess = data.status?.id === 3;
  const stderr =
    (typeof data.stderr === 'string' && data.stderr) ||
    (typeof data.compile_output === 'string' && data.compile_output) ||
    (typeof data.message === 'string' && data.message) ||
    (!isSuccess && typeof data.status?.description === 'string' ? data.status.description : '') ||
    '';

  return {
    success: isSuccess,
    language: langMeta.name,
    output: stdout,
    error: stderr,
    exitCode: isSuccess ? 0 : 1,
    time: data.time !== null && data.time !== undefined && data.time !== '' ? `${data.time}s` : null,
    memory:
      data.memory !== null && data.memory !== undefined && Number.isFinite(Number(data.memory))
        ? `${Math.round((Number(data.memory) / 1024) * 10) / 10} MB`
        : null,
    engine: 'Judge0',
  };
}

async function runWandbox(langMeta, code, stdin) {
  const res = await fetch(
    'https://wandbox.org/api/compile.json',
    fetchOptions({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        compiler: langMeta.wandbox,
        code,
        stdin: stdin || '',
      }),
    })
  );

  if (!res.ok) throw new Error(`Wandbox HTTP ${res.status}`);
  const data = await res.json();
  if (!isPlainObject(data)) throw new Error('Wandbox returned invalid response');
  const stdout = typeof data.program_output === 'string' ? data.program_output : '';
  const stderr =
    (typeof data.program_error === 'string' && data.program_error) ||
    (typeof data.compiler_error === 'string' && data.compiler_error) ||
    (typeof data.compiler_message === 'string' && data.compiler_message) ||
    '';
  const isSuccess = String(data.status) === '0';
  const parsedExit = Number.parseInt(data.status, 10);

  return {
    success: isSuccess,
    language: langMeta.name,
    output: stdout,
    error: stderr,
    exitCode: Number.isFinite(parsedExit) ? parsedExit : isSuccess ? 0 : 1,
    time: null,
    memory: null,
    engine: 'Wandbox',
  };
}

async function runJDoodle(langMeta, code, stdin, clientId, clientSecret) {
  if (!clientId || !clientSecret) {
    throw new Error('JDoodle requires JDOODLE_CLIENT_ID and JDOODLE_CLIENT_SECRET credentials');
  }

  const res = await fetch(
    'https://api.jdoodle.com/v1/execute',
    fetchOptions({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId,
        clientSecret,
        script: code,
        stdin: stdin || '',
        language: langMeta.jdoodle,
        versionIndex: langMeta.jdoodleVersion,
      }),
    })
  );

  if (!res.ok) throw new Error(`JDoodle HTTP ${res.status}`);
  const data = await res.json();
  if (!isPlainObject(data)) throw new Error('JDoodle returned invalid response');
  const isSuccess = data.statusCode === 200;
  const memKb = Number.parseInt(data.memory, 10);

  return {
    success: isSuccess,
    language: langMeta.name,
    output: typeof data.output === 'string' ? data.output : '',
    error: typeof data.error === 'string' ? data.error : '',
    exitCode: isSuccess ? 0 : 1,
    time: data.cpuTime !== null && data.cpuTime !== undefined && data.cpuTime !== '' ? `${data.cpuTime}s` : null,
    memory: Number.isFinite(memKb) ? `${Math.round((memKb / 1024) * 10) / 10} MB` : null,
    engine: 'JDoodle',
  };
}

export async function executeCode(languageKey, sourceCode, stdin = '', preferredEngine = 'auto') {
  if (typeof sourceCode !== 'string' || !sourceCode.trim()) {
    throw new Error('Source code is required');
  }

  const langKey = resolveLanguage(languageKey);
  const langMeta = getLanguageInfo(langKey);

  if (preferredEngine === 'jdoodle' && langKey === 'typescript') {
    throw new Error('JDoodle does not support TypeScript');
  }

  const env = typeof process !== 'undefined' && process.env ? process.env : {};
  const hasJdoodle = Boolean(env.JDOODLE_CLIENT_ID && env.JDOODLE_CLIENT_SECRET);

  const engines =
    preferredEngine === 'judge0' || preferredEngine === 'wandbox' || preferredEngine === 'jdoodle'
      ? [preferredEngine]
      : hasJdoodle && langKey !== 'typescript'
        ? ['judge0', 'wandbox', 'jdoodle']
        : ['judge0', 'wandbox'];
  const errors = [];
  for (const eng of engines) {
    try {
      if (eng === 'judge0') return await runJudge0(langMeta, sourceCode, stdin);
      if (eng === 'wandbox') return await runWandbox(langMeta, sourceCode, stdin);
      if (eng === 'jdoodle') {
        return await runJDoodle(
          langMeta,
          sourceCode,
          stdin,
          env.JDOODLE_CLIENT_ID || '',
          env.JDOODLE_CLIENT_SECRET || ''
        );
      }
    } catch (err) {
      const msg = err?.message || String(err);
      errors.push(`${eng}: ${msg}`);
      console.warn(`Engine ${eng} failed, trying next:`, msg);
    }
  }

  throw new Error(
    errors.length > 0
      ? `All engines failed (${errors.join('; ')})`
      : 'All code execution engines are currently unavailable.'
  );
}
