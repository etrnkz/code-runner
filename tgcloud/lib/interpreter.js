import { fetch } from 'sdk/fetch';

export const PROVIDERS = ['auto', 'codapi', 'wandbox', 'judge0', 'jdoodle'];
export const MAX_OUTPUT_LENGTH = 3500;
export const MAX_TELEGRAM_MESSAGE = 4000;
export const ENGINE_TIMEOUT_MS = 15_000;
export const LANGS_PER_PAGE = 9;

// Compact spec: [name, icon, judge0Id, wandbox, jdoodle, jdoodleVer, sample, aliases, codapi]
const RAW_LANGS = {
  python: ['Python', '🐍', 71, 'cpython-3.14.10', 'python3', '4', 'print("Hello from Python!")', ['py', 'python3'], 'python'],
  javascript: ['JavaScript', '🟡', 63, 'nodejs-20.17.0', 'nodejs', '4', 'console.log("Hello from JS!");', ['js', 'node', 'mjs'], 'javascript'],
  typescript: ['TypeScript', '🔷', 74, 'typescript-5.6.2', null, null, 'const s: string = "Hello TS!";\nconsole.log(s);', ['ts'], null],
  cpp: ['C++', '⚡', 54, 'gcc-head', 'cpp17', '1', '#include <iostream>\nint main(){std::cout<<"Hello C++!\\n";}', ['c++', 'cxx', 'cc'], 'cpp'],
  c: ['C', '⚙️', 50, 'gcc-head-c', 'c', '5', '#include <stdio.h>\nint main(){printf("Hello C!\\n");}', ['clang'], 'c'],
  csharp: ['C#', '💜', 51, 'mono-6.12.0.199', 'csharp', '4', 'using System;\nclass P{static void Main()=>Console.WriteLine("Hello C#!");}', ['cs', 'c#', 'dotnet'], 'csharp'],
  java: ['Java', '☕', 62, 'openjdk-jdk-22+36', 'java', '4', 'public class Main{public static void main(String[]a){System.out.println("Hello Java!");}}', [], 'java'],
  rust: ['Rust', '🦀', 73, 'rust-1.99.1', 'rust', '4', 'fn main(){println!("Hello Rust!");}', ['rs'], 'rust'],
  go: ['Go', '🔵', 60, 'go-1.26.11', 'go', '4', 'package main\nimport "fmt"\nfunc main(){fmt.Println("Hello Go!")}', ['golang'], 'go'],
  kotlin: ['Kotlin', '🟣', 78, null, 'kotlin', '3', 'fun main(){println("Hello Kotlin!")}', ['kt', 'kts'], 'kotlin'],
  swift: ['Swift', '🧡', 83, 'swift-6.0.1', 'swift', '4', 'print("Hello Swift!")', [], 'swift'],
  php: ['PHP', '🐘', 68, 'php-8.3.12', 'php', '4', '<?php echo "Hello PHP!\\n";', [], 'php'],
  ruby: ['Ruby', '💎', 72, 'ruby-3.4.9', 'ruby', '4', 'puts "Hello Ruby!"', ['rb'], 'ruby'],
  bash: ['Bash', '🐚', 46, 'bash', 'bash', '4', 'echo "Hello Bash!"', ['sh', 'shell', 'zsh'], 'sh'],
  sql: ['SQL', '🗄️', 82, null, 'sql', '4', "SELECT 'Hello SQL!' AS msg;", ['sqlite', 'sqlite3'], 'sqlite'],
  r: ['R', '📊', 80, null, 'r', '4', 'cat("Hello R!\\n")', ['rlang'], 'r'],
  lua: ['Lua', '🌙', 64, 'lua-5.4.7', 'lua', '3', 'print("Hello Lua!")', [], 'lua'],
  perl: ['Perl', '🐪', 85, 'perl-5.44.0', 'perl', '4', 'print "Hello Perl!\\n";', ['pl'], null],
  scala: ['Scala', '🔴', 81, 'scala-3.5.1', 'scala', '4', 'object Main extends App{println("Hello Scala!")}', [], 'scala'],
  haskell: ['Haskell', 'λ', 61, 'ghc-9.10.1', 'haskell', '4', 'main = putStrLn "Hello Haskell!"', ['hs'], null],
  elixir: ['Elixir', '💧', 57, 'elixir-1.17.3', 'elixir', '4', 'IO.puts("Hello Elixir!")', ['ex', 'exs'], null],
  erlang: ['Erlang', '📡', 58, 'erlang-27.1', 'erlang', '3', '-module(prog).\n-export([start/0]).\nstart() -> io:fwrite("Hello Erlang!~n").', ['erl'], null],
  clojure: ['Clojure', '🌿', 86, null, 'clojure', '3', '(println "Hello Clojure!")', ['clj'], null],
  fsharp: ['F#', '🔷', 87, null, 'fsharp', '1', 'printfn "Hello F#!"', ['fs', 'f#'], null],
  ocaml: ['OCaml', '🐫', 65, 'ocaml-5.2.0', 'ocaml', '2', 'print_endline "Hello OCaml!"', ['ml'], null],
  groovy: ['Groovy', '☕', 88, 'groovy-4.0.23', 'groovy', '4', 'println "Hello Groovy!"', [], null],
  dart: ['Dart', '🎯', null, null, 'dart', '4', 'void main(){print("Hello Dart!");}', [], 'dart'],
  julia: ['Julia', '🟣', null, 'julia-1.10.5', null, null, 'println("Hello Julia!")', ['jl'], 'julia'],
  zig: ['Zig', '⚡', null, 'zig-0.16.0', null, null, 'const std = @import("std");\npub fn main() void { std.debug.print("Hello Zig!\\n", .{}); }', [], 'zig'],
  nim: ['Nim', '👑', null, 'nim-2.4.2', 'nim', '3', 'echo "Hello Nim!"', [], null],
  d: ['D', '🔶', 56, 'dmd-2.109.1', 'd', '2', 'import std.stdio;\nvoid main(){writeln("Hello D!");}', ['dlang'], null],
  pascal: ['Pascal', '📐', 67, 'fpc-3.2.2', 'pascal', '3', "program p;\nbegin writeln('Hello Pascal!'); end.", ['pas', 'fpc'], null],
  fortran: ['Fortran', '🧮', 59, null, 'fortran', '3', 'program hello\nprint *, "Hello Fortran!"\nend program', ['f90', 'f95'], null],
  cobol: ['COBOL', '🏛️', 77, null, 'cobol', '3', '       IDENTIFICATION DIVISION.\n       PROGRAM-ID. HI.\n       PROCEDURE DIVISION.\n           DISPLAY "Hello COBOL!".\n           STOP RUN.', ['cob', 'cbl'], null],
  lisp: ['Common Lisp', '🧠', 55, 'sbcl-2.4.9', 'clisp', '3', '(format t "Hello Lisp!~%")', ['cl', 'clisp', 'sbcl'], null],
  scheme: ['Scheme', '🌀', null, null, 'scheme', '3', '(display "Hello Scheme!")(newline)', ['scm'], null],
  prolog: ['Prolog', '🦉', 69, null, 'prolog', '2', ":- initialization(main).\nmain :- write('Hello Prolog!'), nl, halt.", ['pro'], null],
  octave: ['Octave', '📈', 66, null, 'octave', '4', 'disp("Hello Octave!");', ['matlab', 'm'], null],
  objc: ['Objective-C', '🍎', 79, null, 'objc', '4', '#import <Foundation/Foundation.h>\nint main(){NSLog(@"Hello Obj-C!");}', ['objectivec'], null],
  vbnet: ['VB.NET', '🟦', 84, null, 'vbn', '4', 'Module M\nSub Main()\nSystem.Console.WriteLine("Hello VB.NET!")\nEnd Sub\nEnd Module', ['vb', 'vb.net'], null],
  asm: ['Assembly', '🔩', 45, null, 'nasm', '4', 'section .data\nm db "Hi",10\nsection .text\nglobal _start\n_start:\nmov eax,4\nmov ebx,1\nmov ecx,m\nmov edx,3\nint 0x80\nmov eax,1\nxor ebx,ebx\nint 0x80', ['nasm', 'assembly', 's'], null],
  basic: ['BASIC', '📼', 47, null, null, null, 'PRINT "Hello BASIC!"', ['fbc', 'freebasic'], null],
  crystal: ['Crystal', '💠', null, 'crystal-1.13.3', null, null, 'puts "Hello Crystal!"', ['cr'], null],
  coffeescript: ['CoffeeScript', '☕', null, null, 'coffeescript', '4', 'console.log "Hello CoffeeScript!"', ['coffee'], null],
  racket: ['Racket', '🎓', null, null, 'racket', '3', '#lang racket\n(displayln "Hello Racket!")', ['rkt'], null],
  brainfuck: ['Brainfuck', '🤯', null, null, 'brainfuck', '0', '++++++++[>++++[>++>+++>+++>+<<<<-]>+>+>->>+[<]<-]>>.>---.+++++++..+++.>>.<-.<.+++.------.--------.>>+.>++.', ['bf'], null],
};

export const LANGUAGES = Object.freeze(
  Object.fromEntries(
    Object.entries(RAW_LANGS).map(([key, [name, icon, judge0Id, wandbox, jdoodle, jdoodleVersion, sample, , codapi]]) => [
      key,
      Object.freeze({ name, icon, judge0Id, wandbox, jdoodle, jdoodleVersion, sample, codapi: codapi || null }),
    ])
  )
);

export const LANGUAGE_KEYS = Object.freeze(Object.keys(LANGUAGES));
export const TOTAL_LANG_PAGES = Math.ceil(LANGUAGE_KEYS.length / LANGS_PER_PAGE);

const LANG_ALIASES = Object.create(null);
for (const [key, spec] of Object.entries(RAW_LANGS)) {
  LANG_ALIASES[key] = key;
  for (const alias of spec[7]) LANG_ALIASES[alias] = key;
}

export const RUNNER_COMMANDS = new Set(Object.keys(LANG_ALIASES));

const RE_NON_LANG = /[^a-z0-9+#.]/g;
const RE_CMD = /^\/([a-zA-Z0-9+#._-]+)(?:@[a-zA-Z0-9_]+)?(?:\s+([\s\S]*))?$/;
const RE_FENCE = /^[ \t]*```([a-zA-Z0-9+#._-]*)[ \t]*\n([\s\S]*?)^[ \t]*```[ \t]*$/m;
const RE_MD_ESCAPE = /([\\_*`[\]])/g;
const RE_TRIPLE_TICK = /```/g;

export const DASHBOARD_EXTRA_ROWS = [
  [
    { text: '🚀 Run Quick Sample', callback_data: 'action:run_sample' },
    { text: '📊 My Stats', callback_data: 'action:stats' },
  ],
];

export function resolveLanguage(input, fallback = 'python') {
  const safeFallback = Object.hasOwn(LANGUAGES, fallback) ? fallback : 'python';
  if (typeof input !== 'string' || !input.trim()) return safeFallback;
  const clean = input.toLowerCase().replace(RE_NON_LANG, '');
  return Object.hasOwn(LANG_ALIASES, clean) ? LANG_ALIASES[clean] : safeFallback;
}

export function getLanguageInfo(langKey) {
  return (typeof langKey === 'string' && Object.hasOwn(LANGUAGES, langKey) && LANGUAGES[langKey]) || LANGUAGES.python;
}

export function escapeMarkdown(text) {
  return String(text ?? '').replace(RE_MD_ESCAPE, '\\$1');
}

export function escapeInlineCode(text, maxLen = 40) {
  const str = String(text ?? '').replace(/`/g, "'");
  return str.length <= maxLen ? str : str.slice(0, maxLen);
}

export function escapeCodeBlock(text, maxLen = MAX_OUTPUT_LENGTH) {
  let str = String(text ?? '').replace(RE_TRIPLE_TICK, "'''");
  if (str.length > maxLen) {
    const suffix = '\n... (truncated)';
    str = `${str.slice(0, Math.max(0, maxLen - suffix.length))}${suffix}`;
  }
  return str.replace(/`$/, "'");
}

export function formatErrorText(err, maxLen = 1000) {
  const raw = String(err?.message || err || 'Unknown error');
  return escapeMarkdown(raw.length <= maxLen ? raw : `${raw.slice(0, maxLen)}...`);
}

export function buildLanguageKeyboard(extraRows = [], page = 0) {
  const safePage = Math.max(0, Math.min(TOTAL_LANG_PAGES - 1, Number(page) || 0));
  const slice = LANGUAGE_KEYS.slice(safePage * LANGS_PER_PAGE, (safePage + 1) * LANGS_PER_PAGE);
  const rows = [];
  for (let i = 0; i < slice.length; i += 3) {
    rows.push(
      slice.slice(i, i + 3).map((key) => {
        const info = LANGUAGES[key];
        return { text: `${info.icon} ${info.name}`, callback_data: `set_lang:${key}` };
      })
    );
  }
  if (TOTAL_LANG_PAGES > 1) {
    const nav = [];
    if (safePage > 0) nav.push({ text: '◀️ Prev', callback_data: `lang_page:${safePage - 1}` });
    nav.push({ text: `${safePage + 1}/${TOTAL_LANG_PAGES}`, callback_data: 'noop' });
    if (safePage < TOTAL_LANG_PAGES - 1) nav.push({ text: 'Next ▶️', callback_data: `lang_page:${safePage + 1}` });
    rows.push(nav);
  }
  return { inline_keyboard: [...rows, ...extraRows] };
}

export function parseExecutionInput(rawText, defaultLanguage = 'python') {
  const safeDefault = resolveLanguage(defaultLanguage, 'python');
  const text = typeof rawText === 'string' ? rawText.trim() : '';
  if (!text) return { language: safeDefault, code: '' };

  const cmdMatch = text.match(RE_CMD);
  if (cmdMatch) {
    const key = cmdMatch[1].toLowerCase().replace(RE_NON_LANG, '');
    if (Object.hasOwn(LANG_ALIASES, key)) {
      return { language: LANG_ALIASES[key], code: (cmdMatch[2] || '').trim() };
    }
  }

  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blockMatch = normalized.match(RE_FENCE);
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

  const overhead = (hasOut ? 20 : 0) + (hasErr ? 35 : 0);
  const budget = Math.max(40, MAX_TELEGRAM_MESSAGE - header.length - overhead);
  const eachCap = hasOut && hasErr ? Math.floor(budget / 2) : budget;

  const parts = [header];
  if (hasOut) parts.push(`\n*Stdout:*\n\`\`\`\n${escapeCodeBlock(res.output, eachCap)}\n\`\`\``);
  if (hasErr) parts.push(`\n*Stderr / Compile Info:*\n\`\`\`\n${escapeCodeBlock(res.error, eachCap)}\n\`\`\``);
  return parts.join('');
}

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const fetchOptions = (extra) =>
  typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
    ? { ...extra, signal: AbortSignal.timeout(ENGINE_TIMEOUT_MS) }
    : extra;

async function runCodapi(langMeta, code, stdin) {
  if (!langMeta.codapi) throw new Error(`Codapi does not support ${langMeta.name}`);
  const res = await fetch(
    'https://api.codapi.org/v1/exec',
    fetchOptions({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sandbox: langMeta.codapi,
        command: 'run',
        files: { '': code },
        ...(stdin ? { stdin } : {}),
      }),
    })
  );
  if (!res.ok) throw new Error(`Codapi HTTP ${res.status}`);
  const data = await res.json();
  if (!isPlainObject(data)) throw new Error('Codapi returned invalid response');
  const isSuccess = data.ok === true;

  return {
    success: isSuccess,
    language: langMeta.name,
    output: typeof data.stdout === 'string' ? data.stdout : '',
    error: typeof data.stderr === 'string' ? data.stderr : '',
    exitCode: isSuccess ? 0 : 1,
    time: typeof data.duration === 'number' ? `${(data.duration / 1000).toFixed(2)}s` : null,
    memory: null,
    engine: 'Codapi',
  };
}

async function runJudge0(langMeta, code, stdin) {
  if (!langMeta.judge0Id) throw new Error(`Judge0 does not support ${langMeta.name}`);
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
    output: typeof data.stdout === 'string' ? data.stdout : '',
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
  if (!langMeta.wandbox) throw new Error(`Wandbox does not support ${langMeta.name}`);
  const res = await fetch(
    'https://wandbox.org/api/compile.json',
    fetchOptions({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ compiler: langMeta.wandbox, code, stdin: stdin || '' }),
    })
  );
  if (!res.ok) throw new Error(`Wandbox HTTP ${res.status}`);
  const data = await res.json();
  if (!isPlainObject(data)) throw new Error('Wandbox returned invalid response');
  const isSuccess = String(data.status) === '0';
  const parsedExit = Number.parseInt(data.status, 10);

  return {
    success: isSuccess,
    language: langMeta.name,
    output: typeof data.program_output === 'string' ? data.program_output : '',
    error:
      (typeof data.program_error === 'string' && data.program_error) ||
      (typeof data.compiler_error === 'string' && data.compiler_error) ||
      (typeof data.compiler_message === 'string' && data.compiler_message) ||
      '',
    exitCode: Number.isFinite(parsedExit) ? parsedExit : isSuccess ? 0 : 1,
    time: null,
    memory: null,
    engine: 'Wandbox',
  };
}

async function runJDoodle(langMeta, code, stdin, clientId, clientSecret) {
  if (!langMeta.jdoodle) throw new Error(`JDoodle does not support ${langMeta.name}`);
  if (!clientId || !clientSecret) {
    throw new Error('JDoodle requires JDOODLE_CLIENT_ID and JDOODLE_CLIENT_SECRET');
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
  const env = typeof process !== 'undefined' && process.env ? process.env : {};
  const hasJdoodle = Boolean(env.JDOODLE_CLIENT_ID && env.JDOODLE_CLIENT_SECRET);

  const engines =
    preferredEngine === 'codapi' ||
    preferredEngine === 'judge0' ||
    preferredEngine === 'wandbox' ||
    preferredEngine === 'jdoodle'
      ? [preferredEngine]
      : [
          ...(langMeta.codapi ? ['codapi'] : []),
          ...(langMeta.wandbox ? ['wandbox'] : []),
          ...(langMeta.judge0Id ? ['judge0'] : []),
          ...(hasJdoodle && langMeta.jdoodle ? ['jdoodle'] : []),
        ];

  if (engines.length === 0) {
    throw new Error(`No available engine configured for ${langMeta.name}`);
  }

  const errors = [];
  for (const eng of engines) {
    try {
      if (eng === 'codapi') return await runCodapi(langMeta, sourceCode, stdin);
      if (eng === 'wandbox') return await runWandbox(langMeta, sourceCode, stdin);
      if (eng === 'judge0') return await runJudge0(langMeta, sourceCode, stdin);
      if (eng === 'jdoodle') {
        return await runJDoodle(langMeta, sourceCode, stdin, env.JDOODLE_CLIENT_ID, env.JDOODLE_CLIENT_SECRET);
      }
    } catch (err) {
      const msg = err?.message || String(err);
      errors.push(`${eng}: ${msg}`);
    }
  }

  throw new Error(`All engines failed (${errors.join('; ')})`);
}
