/**
 * Per-request context for server code, carried through async calls with
 * AsyncLocalStorage. The logger adds it to every line, so all the lines for
 * one /api request share a requestId.
 */
import { AsyncLocalStorage } from "node:async_hooks";

export interface RequestContext {
  requestId: string;
}

// One store per process, on globalThis: if this module is loaded twice (dev
// reloads, test module resets), the logger still reads the context the
// route set.
const STORE = Symbol.for("retweet-viewer.request-context");
type WithStore = typeof globalThis & { [STORE]?: AsyncLocalStorage<RequestContext> };
const storage = ((globalThis as WithStore)[STORE] ??= new AsyncLocalStorage<RequestContext>());

/** Uses the caller's x-request-id when it looks safe, otherwise a new UUID. */
export function requestIdFor(request: Request): string {
  const given = request.headers.get("x-request-id");
  return given && /^[\w.-]{1,64}$/.test(given) ? given : crypto.randomUUID();
}

export function runWithRequestContext<T>(context: RequestContext, fn: () => T): T {
  return storage.run(context, fn);
}

export function currentRequestContext(): RequestContext | undefined {
  return storage.getStore();
}
