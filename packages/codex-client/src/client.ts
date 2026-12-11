import { INTERRUPT_TIMEOUT_MS, MAX_BLANK_CHARS, STEP_TIMEOUT_MS } from "./constants.js";
import type { CodexClientOptions } from "./types.js";

// An answer that will not come: the model is looping or the server went silent. The
// turn has been interrupted, so the same call may be tried again.
export class CodexStuckError extends Error {}

// The parts of a Codex app-server message this client reads: a response to one of
// its requests, or a notification of a turn's start, answer text or end.
type CodexMessage = {
  id?: number;
  result?: { thread: { id: string } };
  error?: { message: string };
  method?: string;
  params?: {
    delta?: string;
    turn?: {
      id: string;
      status: string;
      error: { message: string } | null;
      items: { type: string; text?: string }[];
    };
  };
};

// The message a step of `generate` waits for, and how its promise settles.
type Waiter = {
  match: (message: CodexMessage) => boolean;
  resolve: (message: CodexMessage) => void;
  reject: (error: Error) => void;
};

// Structured answers of the models of a ChatGPT subscription behind a remote Codex
// app-server.
export class CodexClient {
  constructor(private readonly options: CodexClientOptions) {}

  // The Codex app-server speaks JSON-RPC 2.0 over WebSocket, with the `jsonrpc` field
  // omitted on the wire; there is no HTTP API. Each call opens its own connection and
  // an ephemeral thread, sends `messages` as its turns one after another, and hands
  // each turn's last agent message, which `outputSchema` holds to JSON, to `onAnswer`
  // before the next turn is sent.
  async generate(
    model: string,
    instructions: string,
    messages: string[],
    outputSchema: object,
    onAnswer: (answer: unknown) => Promise<void>,
  ): Promise<void> {
    const { url, apiKey, clientName, logger } = this.options;
    const socket = new WebSocket(url, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    // The steps go one after another, so one message is awaited at a time: the
    // response to a request, or the notification that ends a turn.
    // A failure between two steps, such as while an answer is being written, is kept
    // for the next step, which would otherwise wait forever.
    let awaited: Waiter | undefined;
    let failure: Error | undefined;
    // The turn being answered, and the whitespace its answer ends with so far.
    let turnId: string | undefined;
    let blank = 0;
    // A server that stays silent, or never ends a turn, fails the step by time.
    const next = (match: (message: CodexMessage) => boolean, timeout = STEP_TIMEOUT_MS) => {
      let timer: NodeJS.Timeout | undefined;
      return new Promise<CodexMessage>((resolve, reject) => {
        if (failure) return reject(failure);
        awaited = { match, resolve, reject };
        timer = setTimeout(
          () => fail(new CodexStuckError(`no answer in ${timeout / 1000}s`)),
          timeout,
        );
      }).finally(() => clearTimeout(timer));
    };
    let id = 0;
    const send = (method: string, params: object) => {
      socket.send(JSON.stringify({ id: ++id, method, params }));
      return id;
    };
    const request = (method: string, params: object, timeout?: number) => {
      const requestId = send(method, params);
      return next((message) => message.id === requestId, timeout);
    };
    const fail = (error: Error) => {
      failure ??= error;
      awaited?.reject(error);
    };
    socket.onopen = () => awaited?.resolve({});
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(String(data)) as CodexMessage;
      if (message.error) return fail(new Error(message.error.message));
      if (message.method === "turn/started") turnId = message.params!.turn!.id;
      // A model held to a schema may emit whitespace without end, which JSON allows,
      // so the turn never completes while its text keeps coming.
      if (message.method === "item/agentMessage/delta" && turnId) {
        const delta = message.params!.delta!;
        const tail = delta.length - delta.trimEnd().length;
        blank = tail === delta.length ? blank + tail : tail;
        if (blank > MAX_BLANK_CHARS) {
          fail(new CodexStuckError(`over ${MAX_BLANK_CHARS} whitespace characters in a row`));
        }
      }
      if (awaited?.match(message)) awaited.resolve(message);
    };
    socket.onerror = () => fail(new Error("Codex connection failed"));
    // Settles nothing once the last turn has completed: the socket is closed after it.
    socket.onclose = ({ code, reason }) =>
      fail(new Error(`Codex closed the connection: ${code} ${reason}`));

    let threadId: string | undefined;
    try {
      // Resolved by `onopen`.
      await next(() => false);
      await request("initialize", {
        clientInfo: { name: clientName, version: "1" },
      });
      // Read-only and without approvals: the model only answers and never runs a
      // command on the server.
      const { result } = await request("thread/start", {
        model,
        developerInstructions: instructions,
        ephemeral: true,
        sandbox: "read-only",
        approvalPolicy: "never",
      });
      threadId = result!.thread.id;
      for (const [turn, text] of messages.entries()) {
        const start = Date.now();
        blank = 0;
        send("turn/start", {
          threadId,
          input: [{ type: "text", text }],
          outputSchema,
        });
        const { params } = await next(({ method }) => method === "turn/completed");
        const { status, error, items } = params!.turn!;
        turnId = undefined;
        if (status !== "completed") throw new Error(error?.message ?? `Codex turn ${status}`);
        const answer = items.findLast(({ type }) => type === "agentMessage")!.text!;
        logger.debug(
          `${model} answered turn ${turn + 1}/${messages.length} in ${Date.now() - start}ms`,
        );
        await onAnswer(JSON.parse(answer));
      }
    } catch (error) {
      // Closing the socket may leave the turn running, so it is stopped by name.
      if (error instanceof CodexStuckError && turnId) {
        const stuck = turnId;
        // The answer still streaming must not fail the wait for the interrupt.
        turnId = failure = undefined;
        await request("turn/interrupt", { threadId, turnId: stuck }, INTERRUPT_TIMEOUT_MS).catch(
          (e) => logger.warn(`${model} not interrupted: ${e}`),
        );
      }
      throw error;
    } finally {
      socket.close();
    }
  }
}
