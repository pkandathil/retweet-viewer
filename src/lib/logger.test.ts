import { afterEach, describe, expect, it, vi } from "vitest";
import { captureLogs } from "@/test/logs";
import { createLogger, levelFromEnv, prettyOutputEnabled, short } from "./logger";
import { runWithRequestContext } from "./request-context";

let restore = () => {};
afterEach(() => {
  restore();
  vi.unstubAllEnvs();
});

function capture(level?: string) {
  const c = captureLogs(level);
  restore = c.restore;
  return c;
}

describe("createLogger", () => {
  it("writes one JSON object per line with level, time, scope and fields", () => {
    const { lines, raw } = capture();
    createLogger("socialdata").debug({ status: 200, users: 20 }, "response");

    expect(raw[0].endsWith("\n")).toBe(true);
    expect(lines[0]).toMatchObject({ level: "debug", scope: "socialdata", status: 200, users: 20, msg: "response" });
    expect(new Date(lines[0].time as string).toISOString()).toBe(lines[0].time);
  });

  it("leaves out lines below the level", () => {
    const { lines } = capture("info");
    const log = createLogger("t");
    log.debug("hidden");
    log.info("shown");
    expect(lines.map((l) => l.msg)).toEqual(["shown"]);
  });

  it("adds the request id from the request context", () => {
    const { lines } = capture();
    const log = createLogger("t");
    runWithRequestContext({ requestId: "req-1" }, () => log.info("inside"));
    log.info("outside");
    expect(lines[0].requestId).toBe("req-1");
    expect(lines[1].requestId).toBeUndefined();
  });

  it("keeps the request id across awaits", async () => {
    const { lines } = capture();
    const log = createLogger("t");
    await runWithRequestContext({ requestId: "req-2" }, async () => {
      await new Promise((r) => setTimeout(r, 1));
      log.info("later");
    });
    expect(lines[0].requestId).toBe("req-2");
  });

  it("serializes an Error under err with its stack", () => {
    const { lines } = capture();
    createLogger("t").error({ err: new Error("boom") }, "failed");
    expect(lines[0].err).toMatchObject({ type: "Error", message: "boom", stack: expect.stringContaining("logger.test.ts") });
  });

  it("redacts API keys and authorization headers", () => {
    const { lines, raw } = capture();
    createLogger("t").info(
      { apiKey: "k1", authorization: "Bearer k2", headers: { authorization: "Bearer k3" }, nested: { apiKey: "k4" } },
      "oops",
    );
    expect(lines[0]).toMatchObject({
      apiKey: "[redacted]",
      authorization: "[redacted]",
      headers: { authorization: "[redacted]" },
      nested: { apiKey: "[redacted]" },
    });
    expect(raw[0]).not.toMatch(/k[1-4]/);
  });
});

describe("settings", () => {
  it.each([
    ["", "info"],
    ["DEBUG", "debug"],
    ["silent", "silent"],
    ["loud", "info"],
  ])("LOG_LEVEL %j → %s", (value, level) => {
    expect(levelFromEnv(value)).toBe(level);
  });

  it.each([
    [{ NODE_ENV: "development" }, true],
    [{ NODE_ENV: "production" }, false],
    [{ NODE_ENV: "test" }, false],
    [{ NODE_ENV: "production", LOG_FORMAT: "pretty" }, true],
    [{ NODE_ENV: "development", LOG_FORMAT: "JSON" }, false],
  ])("pretty output for %j: %s", (env, pretty) => {
    expect(prettyOutputEnabled(env as unknown as NodeJS.ProcessEnv)).toBe(pretty);
  });
});

describe("short", () => {
  it("cuts long values", () => {
    expect(short("abcdefghijklmnopqrstuvwxyz", 5)).toBe("abcde…");
    expect(short("abc", 5)).toBe("abc");
    expect(short(null)).toBeUndefined();
  });
});
