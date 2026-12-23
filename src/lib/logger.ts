/**
 * Server-side logging with pino. Server only: don't import it from browser code.
 *
 * Production writes one JSON object per line, for log services:
 *   {"level":"debug","time":"2026-12-22T17:18:02.913Z","scope":"socialdata","requestId":"…","status":200,"users":100,"ms":812,"msg":"response"}
 *
 * `next dev` prints the same lines through pino-pretty:
 *   17:18:02.913 DEBUG: [socialdata] response {"requestId":"…","status":200,"users":100,"ms":812}
 *
 * Settings (read once, at the first log):
 *   LOG_LEVEL   trace, debug, info (default), warn, error, fatal or silent
 *   LOG_FORMAT  json or pretty. Default: pretty in development, json otherwise.
 *
 * Usage: `const log = createLogger("scope")`, then `log.debug({ fields }, "message")`.
 * Put an Error under `err` to get its type, message and stack.
 */
import pino, { type DestinationStream, type Logger, type LoggerOptions } from "pino";
import pretty from "pino-pretty";
import { currentRequestContext } from "./request-context";

export type { Logger };

const LEVELS = new Set(["trace", "debug", "info", "warn", "error", "fatal", "silent"]);

/** Never written, even if a field by that name is logged by mistake. */
export const REDACTED_PATHS = [
  "apiKey",
  "*.apiKey",
  "authorization",
  "*.authorization",
  "headers.authorization",
  "*.headers.authorization",
  'headers["authorization"]',
];

export function levelFromEnv(value = process.env.LOG_LEVEL): string {
  const level = value?.trim().toLowerCase();
  return level && LEVELS.has(level) ? level : "info";
}

export function prettyOutputEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const format = env.LOG_FORMAT?.trim().toLowerCase();
  if (format === "pretty") return true;
  if (format === "json") return false;
  return env.NODE_ENV === "development";
}

export function loggerOptions(level = levelFromEnv()): LoggerOptions {
  return {
    level,
    timestamp: pino.stdTimeFunctions.isoTime,
    // "level":"debug" instead of "level":20, which log services read more easily.
    formatters: { level: (label) => ({ level: label }) },
    // requestId (and anything else in the request context) on every line.
    mixin: () => ({ ...currentRequestContext() }),
    redact: { paths: REDACTED_PATHS, censor: "[redacted]" },
  };
}

function createRootLogger(): Logger {
  const options = loggerOptions();
  if (!prettyOutputEnabled()) return pino(options);
  // pino-pretty as a stream in this thread, not a pino transport: transports
  // load their target in a worker, which can't find it once Next has bundled
  // this file ("unable to determine transport target").
  const stream = pretty({
    colorize: !process.env.NO_COLOR,
    translateTime: "SYS:HH:MM:ss.l",
    ignore: "pid,hostname,scope",
    messageFormat: "[{scope}] {msg}",
    singleLine: true,
    sync: true,
  });
  return pino(options, stream);
}

// Kept on globalThis so dev-server reloads reuse one logger instead of making
// another on every change.
const ROOT = Symbol.for("retweet-viewer.logger");
type WithRoot = typeof globalThis & { [ROOT]?: Logger };

export function rootLogger(): Logger {
  const g = globalThis as WithRoot;
  return (g[ROOT] ??= createRootLogger());
}

/**
 * Replaces the root logger, or with no argument goes back to the default.
 * For tests: loggers made by createLogger afterwards write to the new one.
 */
export function setRootLogger(logger?: Logger): void {
  (globalThis as WithRoot)[ROOT] = logger;
}

/** A pino logger whose lines carry `scope`. */
export function createLogger(scope: string): Logger {
  return rootLogger().child({ scope });
}

/** A root logger that writes to `stream`, with the app's options. */
export function createLoggerTo(stream: DestinationStream, level = "debug"): Logger {
  return pino(loggerOptions(level), stream);
}

/** Long opaque values (cursors) cut down for logs. */
export function short(value: string | null | undefined, max = 16): string | undefined {
  if (value == null) return undefined;
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

/** Milliseconds since `start` (from performance.now()). */
export function since(start: number): number {
  return Math.round(performance.now() - start);
}
