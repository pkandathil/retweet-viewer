import { Writable } from "node:stream";
import { createLoggerTo, setRootLogger } from "@/lib/logger";

export interface LogLine {
  level: string;
  scope?: string;
  msg: string;
  requestId?: string;
  [field: string]: unknown;
}

/**
 * Sends logs to an array instead of stdout. Loggers made with createLogger
 * after this call write there, so import route modules afterwards. Call the
 * returned `restore` when done.
 */
export function captureLogs(level = "debug") {
  const lines: LogLine[] = [];
  const raw: string[] = [];
  const stream = new Writable({
    write(chunk, _encoding, done) {
      const text = String(chunk);
      raw.push(text);
      lines.push(JSON.parse(text));
      done();
    },
  });
  setRootLogger(createLoggerTo(stream, level));
  return { lines, raw, restore: () => setRootLogger(undefined) };
}
