# Architecture

[← Back to README](../README.md)

- [tgcloud/schema.js](../tgcloud/schema.js) — `users` and `executions` tables (`sdk/db`)
- [tgcloud/lib/interpreter.js](../tgcloud/lib/interpreter.js) — Language map, parser, formatters, keyboard builder, and Judge0/Wandbox/JDoodle router
- [tgcloud/handlers/message.js](../tgcloud/handlers/message.js) — Command & code execution handler
- [tgcloud/handlers/callback_query.js](../tgcloud/handlers/callback_query.js) — Inline button handler
- [tests/interpreter.test.js](../tests/interpreter.test.js) — Unit tests using `node:test`
