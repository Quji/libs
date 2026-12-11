// Where the client writes a line per answered turn and a failed interrupt; a Nest
// `Logger` fits it.
export type CodexLogger = {
  debug(message: string): void;
  warn(message: string): void;
};

export type CodexClientOptions = {
  // The app-server's WebSocket address, such as `wss://codex.example.com/`.
  url: string;
  // Sent as the bearer token of the handshake.
  apiKey: string;
  // How the client introduces itself in `initialize`.
  clientName: string;
  logger: CodexLogger;
};
