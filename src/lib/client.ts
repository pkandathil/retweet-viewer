/**
 * What the UI calls to load data. The app uses `httpClient` (the /api routes);
 * Storybook uses `createMockClient`, which needs no server.
 */
import { isLookupErrorCode } from "./errors";
import { parsePostUrl } from "./post-url";
import { mockSource } from "./source";
import { LookupError, type MediaPage, type RetweetersPage } from "./types";

export interface RetweetersClient {
  findRetweeters(postUrl: string, cursor: string | null, signal?: AbortSignal): Promise<RetweetersPage>;
  getProfileMedia(handle: string, cursor: string | null, signal?: AbortSignal): Promise<MediaPage>;
}

async function getJson<T>(path: string, params: Record<string, string | null>, signal?: AbortSignal): Promise<T> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
  const res = await fetch(`${path}?${qs}`, { signal });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new LookupError(isLookupErrorCode(body?.error) ? body.error : "unknown");
  }
  return body as T;
}

export const httpClient: RetweetersClient = {
  findRetweeters: (postUrl, cursor, signal) =>
    getJson<RetweetersPage>("/api/retweeters", { url: postUrl, cursor }, signal),
  getProfileMedia: (handle, cursor, signal) =>
    getJson<MediaPage>(`/api/profiles/${encodeURIComponent(handle)}/media`, { cursor }, signal),
};

function wait(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(signal.reason);
    });
  });
}

/** Calls the mock source directly, after `delayMs`, like a network would. */
export function createMockClient(delayMs = 600): RetweetersClient {
  return {
    async findRetweeters(postUrl, cursor, signal) {
      await wait(delayMs, signal);
      const post = parsePostUrl(postUrl);
      if (!post) throw new LookupError("invalid_url");
      return mockSource.getRetweeters(post, cursor);
    },
    async getProfileMedia(handle, cursor, signal) {
      await wait(delayMs, signal);
      return mockSource.getProfileMedia(handle, cursor);
    },
  };
}
