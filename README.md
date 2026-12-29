# code-interpreter-tgcloud-bot

Serverless Telegram bot for running code in 10 languages directly in chat, built on **tgcloud** with automatic Judge0 → Wandbox failover (plus optional JDoodle).

[Commands](./docs/commands.md) · [Architecture](./docs/architecture.md)

## Features

- **10 Languages**: Python, JavaScript, TypeScript, C++, C, Rust, Go, Bash, Java, PHP.
- **Multi-Engine Failover**: Routes through Judge0 CE with automatic fallback to Wandbox (optional JDoodle).
- **Flexible Input**: Send shortcut commands (`/py`, `/js`, `/rs`, ...), fenced Markdown code blocks, or raw code in your default language.
- **Inline Controls**: One-tap language switching, sample runner, and per-user execution stats.
- **Execution Logging**: Stores user preferences, run counts, outputs, exit codes, and durations via `sdk/db`.

## Quick Start

```bash
npm install
npm test
npm run deploy
```
