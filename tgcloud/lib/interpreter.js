import { fetch } from 'sdk/fetch';

export const PROVIDERS = ['auto', 'judge0', 'wandbox', 'jdoodle'];
export const MAX_OUTPUT_LENGTH = 3500;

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

const LANG_ALIASES = {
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
};

export function resolveLanguage(input) {
  if (typeof input !== 'string' || !input.trim()) return 'python';
  const clean = input.toLowerCase().replace(/[^a-z0-9+#]/g, '');
  return LANG_ALIASES[clean] || 'python';
}

export function escapeMarkdown(text) {
  return String(text ?? '').replace(/([_*`[\]])/g, '\\$1');
}

export function escapeCodeBlock(text) {
  const str = String(text ?? '').replace(/`/g, "'");
  if (str.length <= MAX_OUTPUT_LENGTH) return str;
  return `${str.slice(0, MAX_OUTPUT_LENGTH)}\n... (truncated)`;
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
        { text: '🐚 Bash', callback_data: 'set_lang:bash' },
        { text: '☕ Java', callback_data: 'set_lang:java' },
        { text: '🐘 PHP', callback_data: 'set_lang:php' },
      ],
      ...extraRows,
    ],
  };
}

export function parseExecutionInput(rawText, defaultLanguage = 'python') {
  const text = typeof rawText === 'string' ? rawText.trim() : '';
  if (!text) return { language: resolveLanguage(defaultLanguage), code: '' };

  const prefixMatch = text.match(
    /^\/(py|python|python3|js|node|javascript|ts|typescript|cpp|c\+\+|c|rs|rust|go|golang|sh|bash|shell|java|php)(?:\s+([\s\S]+))?$/i
  );
  if (prefixMatch) {
    return {
      language: resolveLanguage(prefixMatch[1]),
      code: (prefixMatch[2] || '').trim(),
    };
  }

  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blockMatch = normalized.match(/```([a-zA-Z0-9+#]*)[ \t]*\n([\s\S]*?)```/);
  if (blockMatch) {
    return {
      language: blockMatch[1] ? resolveLanguage(blockMatch[1]) : resolveLanguage(defaultLanguage),
      code: blockMatch[2].trim(),
    };
  }

  return { language: resolveLanguage(defaultLanguage), code: text };
}

export function formatExecutionReply(langKey, res, titlePrefix = '') {
  const langInfo = LANGUAGES[langKey] || LANGUAGES.python;
  const heading = titlePrefix ? `${titlePrefix} ${langInfo.name}` : `${langInfo.name} Execution`;
  let reply = `*${langInfo.icon} ${heading}*\n`;
  if (res.time) {
    reply += `⏱️ *Time:* \`${escapeCodeBlock(res.time)}\` | 💾 *Mem:* \`${escapeCodeBlock(res.memory || 'N/A')}\`\n`;
  }
  if (res.output) {
    reply += `\n*Stdout:*\n\`\`\`\n${escapeCodeBlock(res.output)}\n\`\`\``;
  }
  if (res.error) {
    reply += `\n*Stderr / Compile Info:*\n\`\`\`\n${escapeCodeBlock(res.error)}\n\`\`\``;
  }
  if (!res.output && !res.error) {
    reply += `\n_Process finished with exit code ${res.exitCode} (No output)._`;
  }
  return reply;
}

async function runJudge0(langMeta, code, stdin) {
  const res = await fetch('https://ce.judge0.com/submissions?wait=true', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      source_code: code,
      language_id: langMeta.judge0Id,
      stdin: stdin || undefined,
    }),
  });

  if (!res.ok) throw new Error(`Judge0 HTTP ${res.status}`);
  const data = await res.json();
  if (!data || typeof data !== 'object') throw new Error('Judge0 returned invalid response');
  const stdout = typeof data.stdout === 'string' ? data.stdout : '';
  const stderr =
    (typeof data.stderr === 'string' && data.stderr) ||
    (typeof data.compile_output === 'string' && data.compile_output) ||
    '';
  const isSuccess = data.status?.id === 3;

  return {
    success: isSuccess,
    language: langMeta.name,
    output: stdout,
    error: stderr,
    exitCode: isSuccess ? 0 : 1,
    time: data.time ? `${data.time}s` : null,
    memory: data.memory ? `${Math.round((data.memory / 1024) * 10) / 10} MB` : null,
    engine: 'Judge0',
  };
}

async function runWandbox(langMeta, code, stdin) {
  const res = await fetch('https://wandbox.org/api/compile.json', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      compiler: langMeta.wandbox,
      code,
      stdin: stdin || '',
    }),
  });

  if (!res.ok) throw new Error(`Wandbox HTTP ${res.status}`);
  const data = await res.json();
  if (!data || typeof data !== 'object') throw new Error('Wandbox returned invalid response');
  const stdout = typeof data.program_output === 'string' ? data.program_output : '';
  const stderr =
    (typeof data.program_error === 'string' && data.program_error) ||
    (typeof data.compiler_error === 'string' && data.compiler_error) ||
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

  const res = await fetch('https://api.jdoodle.com/v1/execute', {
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
  });

  if (!res.ok) throw new Error(`JDoodle HTTP ${res.status}`);
  const data = await res.json();
  if (!data || typeof data !== 'object') throw new Error('JDoodle returned invalid response');
  const isSuccess = data.statusCode === 200;
  const memKb = Number.parseInt(data.memory, 10);

  return {
    success: isSuccess,
    language: langMeta.name,
    output: typeof data.output === 'string' ? data.output : '',
    error: typeof data.error === 'string' ? data.error : '',
    exitCode: isSuccess ? 0 : 1,
    time: data.cpuTime ? `${data.cpuTime}s` : null,
    memory: Number.isFinite(memKb) ? `${Math.round((memKb / 1024) * 10) / 10} MB` : null,
    engine: 'JDoodle',
  };
}

export async function executeCode(languageKey, sourceCode, stdin = '', preferredEngine = 'auto') {
  if (typeof sourceCode !== 'string' || !sourceCode.trim()) {
    throw new Error('Source code is required');
  }

  const langKey = resolveLanguage(languageKey);
  const langMeta = LANGUAGES[langKey] || LANGUAGES.python;

  const engines =
    preferredEngine === 'judge0' || preferredEngine === 'wandbox' || preferredEngine === 'jdoodle'
      ? [preferredEngine]
      : ['judge0', 'wandbox'];

  const env = typeof process !== 'undefined' && process.env ? process.env : {};
  let lastError = null;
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
      lastError = err;
      console.warn(`Engine ${eng} failed, trying next:`, err?.message || err);
    }
  }

  throw lastError || new Error('All code execution engines are currently unavailable.');
}
