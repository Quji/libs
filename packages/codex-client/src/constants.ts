// The characters one message may hold: the app-server refuses a longer one.
export const CODEX_MAX_MESSAGE_CHARS = 1_048_576;

// How long one step of a call may take. The longest seen, a digest of a day's news
// on a few hundred stocks, took about six minutes.
export const STEP_TIMEOUT_MS = 10 * 60_000;

// How long a stuck turn's interrupt is waited for before the socket is closed.
export const INTERRUPT_TIMEOUT_MS = 10_000;

// The whitespace in a row no real answer holds: past it the model is looping.
export const MAX_BLANK_CHARS = 2000;
