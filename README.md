# code-interpreter-tgcloud-bot

Serverless Telegram bot for running code in **46 programming languages** directly in chat, built on **tgcloud** with automatic Codapi → Wandbox → Judge0 → JDoodle failover.

[Commands](./docs/commands.md) · [Architecture](./docs/architecture.md)

## Features

- **46 Languages**: Python, JS, TS, C++, C, C#, Java, Rust, Go, Kotlin, Swift, PHP, Ruby, Bash, SQL, R, Lua, Perl, Scala, Haskell, Elixir, Erlang, Clojure, F#, OCaml, Groovy, Dart, Julia, Zig, Nim, D, Pascal, Fortran, COBOL, Lisp, Scheme, Prolog, Octave, Objective-C, VB.NET, Assembly, BASIC, Crystal, CoffeeScript, Racket, Brainfuck.
- **Multi-Engine Failover**: Routes through Codapi with automatic fallback to Wandbox, Judge0 CE, and optional JDoodle (`JDOODLE_CLIENT_ID` / `JDOODLE_CLIENT_SECRET`).
- **Paginated Inline Picker**: Browse all languages cleanly with `◀️ Prev` / `Next ▶️` controls.
- **Flexible Input**: Shortcut commands (`/py`, `/js`, `/rs`, ...), fenced Markdown blocks, or raw code.
- **Execution Logging**: Per-user preferences, run counts, outputs, exit codes, and durations via `sdk/db`.

## Quick Start

```bash
npm install
npm test
npx tgcloud login && npx tgcloud push && npx tgcloud migrate
```
