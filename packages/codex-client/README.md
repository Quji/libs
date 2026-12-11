# @quji-libs/codex-client

Client for structured answers of the models of a ChatGPT subscription behind a
remote [Codex app-server](https://github.com/openai/codex). The app-server speaks
JSON-RPC 2.0 over WebSocket, with the `jsonrpc` field omitted on the wire; it has
no HTTP API.

```bash
pnpm add @quji-libs/codex-client
```

Node 26 or newer: the client opens Node's global `WebSocket`, which takes the
handshake headers the browser's does not.

```ts
import { CodexClient } from "@quji-libs/codex-client";

const client = new CodexClient({
  url: "wss://codex.example.com/",
  apiKey,
  clientName: "my-app",
  logger: console,
});
await client.generate(
  "gpt-6.1-sol",
  instructions,
  [firstPart, secondPart],
  outputSchema,
  async (answer) => save(answer),
);
```

## Calls

Each call opens its own connection, sends `initialize`, and starts an ephemeral
thread with the instructions as its developer instructions. The thread is
read-only and asks for no approvals, so the model only answers and never runs a
command on the server. The messages go as turns of that thread one after another,
each held to `outputSchema` (a JSON Schema). The last agent message of a turn is
parsed as JSON and handed to `onAnswer` before the next turn is sent, so a caller
can store a part while the next one is answered. The thread keeps the earlier
turns in view, and a long session may reach the model's context window; that
fails the call like any other error.

The app-server refuses a message over `CODEX_MAX_MESSAGE_CHARS` (1 048 576)
characters, so a larger input has to be split into turns by the caller.

## Stuck answers

A model held to a JSON schema may emit whitespace without end, which JSON allows,
and the turn never completes. A call is therefore cut off after 2000 whitespace
characters in a row, or when a step of it takes over 10 minutes. The turn is
stopped with `turn/interrupt`, and the call fails with `CodexStuckError`, which a
caller may answer by trying the call again.
