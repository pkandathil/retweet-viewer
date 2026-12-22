import { afterEach, describe, expect, it, vi } from "vitest";
import { createMockClient, httpClient } from "./client";
import { LookupError } from "./types";

function respond(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("httpClient", () => {
  it("asks for a page of retweeters with the url and cursor", async () => {
    const fetchMock = respond(200, { profiles: [], nextCursor: null });
    await httpClient.findRetweeters("https://x.com/a/status/9", "18");
    const url = new URL(fetchMock.mock.calls[0][0], "http://localhost");
    expect(url.pathname).toBe("/api/retweeters");
    expect(url.searchParams.get("url")).toBe("https://x.com/a/status/9");
    expect(url.searchParams.get("cursor")).toBe("18");
  });

  it("leaves out an empty cursor", async () => {
    const fetchMock = respond(200, { profiles: [], nextCursor: null });
    await httpClient.findRetweeters("https://x.com/a/status/9", null);
    expect(fetchMock.mock.calls[0][0]).not.toContain("cursor");
  });

  it("encodes the handle in the media path", async () => {
    const fetchMock = respond(200, { items: [], total: 0, nextCursor: null });
    await httpClient.getProfileMedia("a b", null);
    expect(fetchMock.mock.calls[0][0]).toMatch(/^\/api\/profiles\/a%20b\/media/);
  });

  it("turns an error response into a LookupError with its code", async () => {
    respond(429, { error: "rate_limited" });
    await expect(httpClient.findRetweeters("x", null)).rejects.toEqual(new LookupError("rate_limited"));
  });

  it("uses `unknown` for errors it doesn't recognise", async () => {
    respond(502, { error: "bad_gateway" });
    await expect(httpClient.findRetweeters("x", null)).rejects.toEqual(new LookupError("unknown"));
  });

  it("uses `unknown` when the error body isn't JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>oops</html>", { status: 500 })));
    await expect(httpClient.findRetweeters("x", null)).rejects.toEqual(new LookupError("unknown"));
  });
});

describe("createMockClient", () => {
  it("rejects a link that isn't a post", async () => {
    await expect(createMockClient(0).findRetweeters("nope", null)).rejects.toEqual(new LookupError("invalid_url"));
  });

  it("can be cancelled while it waits", async () => {
    const controller = new AbortController();
    const pending = createMockClient(1000).findRetweeters("x.com/a/status/9", null, controller.signal);
    controller.abort();
    await expect(pending).rejects.toBeDefined();
  });
});
