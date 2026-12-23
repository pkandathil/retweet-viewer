import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { captureLogs } from "@/test/logs";

/** Fresh route module each time, so the source and its cache start empty. */
async function loadRoute() {
  vi.resetModules();
  return (await import("./route")).GET;
}

function request(query: string) {
  return new NextRequest(`http://localhost/api/retweeters?${query}`);
}

function urlParam(postUrl: string) {
  return `url=${encodeURIComponent(postUrl)}`;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("GET /api/retweeters with the mock source (no API key)", () => {
  beforeEach(() => {
    vi.stubEnv("SOCIALDATA_API_KEY", "");
  });

  it("returns a page of profiles", async () => {
    const GET = await loadRoute();
    const res = await GET(request(urlParam("https://x.com/a/status/1870000000000000000")));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.profiles.length).toBeGreaterThan(0);
    expect(body.nextCursor).not.toBeNull();
  });

  it.each([
    ["", 400, "invalid_url"],
    ["url=not-a-link", 400, "invalid_url"],
    ["url=x.com/a/status/1", 404, "no_retweets"],
    ["url=x.com/a/status/2", 422, "not_enough_retweets"],
    ["url=x.com/a/status/3", 429, "rate_limited"],
  ])("%j → %i %s", async (query, status, error) => {
    const GET = await loadRoute();
    const res = await GET(request(query));
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error });
  });

  it("refuses to serve mock data in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const GET = await loadRoute();
    const res = await GET(request(urlParam("https://x.com/a/status/1870000000000000000")));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "unknown" });
  });
});

describe("GET /api/retweeters with SocialData", () => {
  const post = "https://x.com/jack/status/1870000000000000000";
  let fetchMock: ReturnType<typeof vi.fn>;

  function users(count: number) {
    return Array.from({ length: count }, (_, i) => ({
      id_str: String(i + 1),
      name: `User ${i + 1}`,
      screen_name: `user${i + 1}`,
      profile_image_url_https: null,
      followers_count: 10,
      friends_count: 5,
      statuses_count: 100,
    }));
  }

  /** One photo post: every account has media unless a test says otherwise. */
  const ONE_PHOTO = {
    tweets: [
      {
        id_str: "40",
        user: { screen_name: "someone" },
        entities: { media: [{ id_str: "41", type: "photo", media_url_https: "https://pbs.twimg.com/media/P.jpg" }] },
      },
    ],
    next_cursor: null,
  };

  /** Retweeters responses, in order. Media searches answer with `searchBody`. */
  let queue: Array<[number, unknown]>;
  let searchBody: unknown;

  function respond(status: number, body: unknown) {
    queue.push([status, body]);
  }

  function retweeterCalls(): string[] {
    return fetchMock.mock.calls.map(([u]) => String(u)).filter((u) => u.includes("/retweeted_by"));
  }

  function searchCalls(): string[] {
    return fetchMock.mock.calls.map(([u]) => String(u)).filter((u) => u.includes("/twitter/search"));
  }

  beforeEach(() => {
    vi.stubEnv("SOCIALDATA_API_KEY", "test-key");
    queue = [];
    searchBody = ONE_PHOTO;
    fetchMock = vi.fn(async (input: URL | string) => {
      const [status, body] = String(input).includes("/twitter/search")
        ? [200, searchBody]
        : (queue.shift() ?? [500, { message: "no more stubbed responses" }]);
      return new Response(JSON.stringify(body), { status });
    });
    vi.stubGlobal("fetch", fetchMock);
  });

  it("returns the first 9 retweeters of the post", async () => {
    respond(200, { users: users(20), next_cursor: "next-1" });
    const GET = await loadRoute();
    const res = await GET(request(urlParam(post)));

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.profiles).toHaveLength(9);
    expect(body.profiles[0]).toMatchObject({ id: "1", handle: "user1", profileUrl: "https://x.com/user1" });
    expect(body.nextCursor).toEqual(expect.any(String));

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://api.socialdata.tools/twitter/tweets/1870000000000000000/retweeted_by");
    expect(init.headers.Authorization).toBe("Bearer test-key");
  });

  it("pages through the cached response, then fetches SocialData's next page", async () => {
    respond(200, { users: users(20), next_cursor: "next-1" });
    respond(200, { users: users(3), next_cursor: null });
    const GET = await loadRoute();

    const sizes: number[] = [];
    let cursor: string | null = null;
    do {
      const query: string = urlParam(post) + (cursor ? `&cursor=${encodeURIComponent(cursor)}` : "");
      const body = await (await GET(request(query))).json();
      sizes.push(body.profiles.length);
      cursor = body.nextCursor;
    } while (cursor && sizes.length < 10);

    // The second app page fills from SocialData's next page.
    expect(sizes).toEqual([9, 9, 5]);
    expect(retweeterCalls()).toHaveLength(2);
    expect(retweeterCalls()[1]).toContain("cursor=next-1");
  });

  it.each(["", "url=not-a-link", `url=${encodeURIComponent("https://example.com/jack/status/1")}`])(
    "rejects %j without calling the API",
    async (query) => {
      const GET = await loadRoute();
      const res = await GET(request(query));
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "invalid_url" });
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("answers 404 no_retweets for a post nobody retweeted", async () => {
    respond(200, { users: [], next_cursor: null });
    const GET = await loadRoute();
    const res = await GET(request(urlParam(post)));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "no_retweets" });
  });

  it.each([
    [404, 404, "post_not_found"],
    [429, 429, "rate_limited"],
    [401, 500, "unknown"],
    [402, 500, "unknown"],
    [500, 500, "unknown"],
  ])("maps a SocialData %i to %i %s", async (upstream, status, error) => {
    respond(upstream, { status: "error", message: "x" });
    const GET = await loadRoute();
    const res = await GET(request(urlParam(post)));
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error });
  });

  it("serves the same post from the cache, whichever link form is used", async () => {
    respond(200, { users: users(20), next_cursor: "next-1" });
    const GET = await loadRoute();

    const first = await GET(request(urlParam(post)));
    const second = await GET(request(urlParam("twitter.com/jack/status/1870000000000000000?s=20")));

    expect(await second.json()).toEqual(await first.json());
    expect(retweeterCalls()).toHaveLength(1);
    // The second lookup's card media came from the cache too.
    expect(searchCalls()).toHaveLength(9);
  });

  it("caches a no-retweets answer", async () => {
    respond(200, { users: [] });
    const GET = await loadRoute();
    await GET(request(urlParam(post)));
    const res = await GET(request(urlParam(post)));
    expect(res.status).toBe(404);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("logs each step at debug level with one request id, without the API key", async () => {
    const logs = captureLogs("debug");
    try {
      respond(200, { users: users(20), next_cursor: "next-1" });
      const GET = await loadRoute();
      const res = await GET(request(urlParam(post)));
      const requestId = res.headers.get("x-request-id");

      expect(requestId).toMatch(/^[0-9a-f-]{36}$/);
      // The per-profile media searches run in parallel, so check them apart.
      const isMedia = (l: Record<string, unknown>) =>
        l.path === "/twitter/search" || "handle" in l || String(l.msg).startsWith("media");
      expect(logs.lines.filter((l) => !isMedia(l)).map((l) => `${l.scope} ${l.msg}`)).toEqual([
        "source using SocialData",
        "socialdata request",
        "socialdata response",
        "socialdata cache miss",
        "socialdata retweeters with media",
        "api/retweeters ok",
      ]);
      expect(logs.lines.filter((l) => l.msg === "media cache miss")).toHaveLength(9);
      expect(logs.lines.map((l) => l.requestId)).toEqual(logs.lines.map(() => requestId));
      expect(logs.lines.find((l) => l.msg === "response")).toMatchObject({ status: 200, users: 20, next_cursor: "next-1" });
      expect(logs.lines.find((l) => l.msg === "retweeters with media")).toMatchObject({
        checked: 9,
        sent: 9,
        dropped: 0,
        more: true,
      });
      expect(logs.lines.at(-1)).toMatchObject({ post: "1870000000000000000", status: 200, profiles: 9, more: true });
      expect(logs.raw.join("")).not.toContain("test-key");
    } finally {
      logs.restore();
    }
  });

  it("adds each profile's latest media posts to its card", async () => {
    respond(200, { users: users(9), next_cursor: null });
    searchBody = {
      tweets: [
        { id_str: "50", user: { screen_name: "user1" }, entities: { media: null } },
        {
          id_str: "51",
          user: { screen_name: "user1" },
          entities: {
            media: [
              {
                id_str: "61",
                type: "photo",
                media_url_https: "https://pbs.twimg.com/media/A.jpg",
                original_info: { width: 1920, height: 1280 },
              },
            ],
          },
        },
      ],
      next_cursor: null,
    };
    const GET = await loadRoute();
    const body = await (await GET(request(urlParam(post)))).json();

    expect(searchCalls()).toHaveLength(9);
    expect(body.profiles[0].recentMedia).toEqual([
      expect.objectContaining({
        id: "61",
        kind: "image",
        thumbnailUrl: "https://pbs.twimg.com/media/A?format=jpg&name=360x360",
        fullUrl: "https://pbs.twimg.com/media/A?format=jpg&name=large",
      }),
    ]);
  });

  it("answers 422 not_enough_retweets when no retweeter has media", async () => {
    respond(200, { users: users(9), next_cursor: null });
    searchBody = { tweets: [], next_cursor: null };
    const GET = await loadRoute();
    const res = await GET(request(urlParam(post)));
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: "not_enough_retweets" });
  });

  it("leaves out profiles whose media search fails", async () => {
    respond(200, { users: users(9), next_cursor: null });
    searchBody = { message: "not a search response" };
    const GET = await loadRoute();
    const res = await GET(request(urlParam(post)));
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: "not_enough_retweets" });
  });

  it("keeps a safe x-request-id from the caller", async () => {
    respond(200, { users: users(20), next_cursor: null });
    const GET = await loadRoute();
    const res = await GET(
      new NextRequest(`http://localhost/api/retweeters?${urlParam(post)}`, { headers: { "x-request-id": "abc-123" } }),
    );
    expect(res.headers.get("x-request-id")).toBe("abc-123");

    const bad = await GET(
      new NextRequest(`http://localhost/api/retweeters?url=x`, { headers: { "x-request-id": "bad id; with spaces" } }),
    );
    expect(bad.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("logs unexpected failures at error level with the cause", async () => {
    const logs = captureLogs("error");
    try {
      respond(402, { status: "error", message: "Insufficient balance" });
      const GET = await loadRoute();
      await GET(request(urlParam(post)));
      expect(logs.lines).toHaveLength(1);
      expect(logs.lines[0]).toMatchObject({
        level: "error",
        scope: "api/retweeters",
        msg: "lookup failed",
        status: 500,
        err: { message: expect.stringContaining("402") },
      });
    } finally {
      logs.restore();
    }
  });

  it("tries again after a failed call", async () => {
    respond(429, {});
    respond(200, { users: users(20), next_cursor: null });
    const GET = await loadRoute();
    expect((await GET(request(urlParam(post)))).status).toBe(429);
    expect((await GET(request(urlParam(post)))).status).toBe(200);
    expect(retweeterCalls()).toHaveLength(2);
  });
});
