import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CARD_MEDIA_COUNT,
  createSocialDataSource,
  decodeCursor,
  encodeCursor,
  fetchMediaPosts,
  fetchRetweetedBy,
  toMediaItem,
  toMediaPage,
  toProfile,
  type SocialDataMedia,
  type SocialDataSearchResponse,
  type SocialDataTweet,
  type SocialDataUser,
} from "./socialdata";
import { MEDIA_PAGE_SIZE, PROFILE_PAGE_SIZE } from "./source";
import { LookupError } from "./types";

const post = { handle: "jack", statusId: "1870000000000000000" };

function user(n: number, extra: Partial<SocialDataUser> = {}): SocialDataUser {
  return {
    id_str: `10${n}`,
    name: `User ${n}`,
    screen_name: `user${n}`,
    profile_image_url_https: `https://pbs.twimg.com/profile_images/${n}/a_normal.jpg`,
    followers_count: 100 + n,
    friends_count: 50 + n,
    statuses_count: 1000 + n,
    ...extra,
  };
}

function users(count: number) {
  return Array.from({ length: count }, (_, i) => user(i));
}

function photo(n: number, extra: Partial<SocialDataMedia> = {}): SocialDataMedia {
  return {
    id_str: `20${n}`,
    type: "photo",
    media_url_https: `https://pbs.twimg.com/media/P${n}.jpg`,
    original_info: { width: 1200, height: 800 },
    ...extra,
  };
}

function tweet(n: number, media: SocialDataMedia[] | null = [photo(n)], handle = "user0"): SocialDataTweet {
  return { id_str: `30${n}`, user: { screen_name: handle }, entities: { media } };
}

function tweets(count: number, handle = "user0", from = 0) {
  return Array.from({ length: count }, (_, i) => tweet(from + i, undefined, handle));
}

const NO_MEDIA: SocialDataSearchResponse = { tweets: [], next_cursor: null };

/** One media post: what every account has unless a test says otherwise. */
function oneMedia(handle: string): [number, unknown] {
  return [200, { tweets: tweets(1, handle), next_cursor: null }];
}

/**
 * Stubs fetch. Retweeters calls (and any non-search call) get `responses` in
 * order; media searches get `search(handle, cursor)`, which defaults to one
 * media post per account.
 */
function stubFetch(
  ...args: Array<[number, unknown]> | [...Array<[number, unknown]>, (handle: string, cursor: string | null) => [number, unknown]]
) {
  const last = args.at(-1);
  const search = typeof last === "function" ? last : oneMedia;
  const responses = (typeof last === "function" ? args.slice(0, -1) : args) as Array<[number, unknown]>;
  const fetchMock = vi.fn<(input: URL | string, init?: { headers: Record<string, string> }) => Promise<Response>>(async (input) => {
    const url = new URL(String(input));
    const [status, body] =
      url.pathname === "/twitter/search"
        ? search(url.searchParams.get("query")!.match(/from:(\w+)/)![1], url.searchParams.get("cursor"))
        : (responses.shift() ?? [500, { message: "no more stubbed responses" }]);
    return new Response(JSON.stringify(body), { status });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** The URLs fetched whose path contains `part`. */
function callsTo(fetchMock: ReturnType<typeof stubFetch>, part: string): string[] {
  return fetchMock.mock.calls.map(([u]) => String(u)).filter((u) => new URL(u).pathname.includes(part));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchRetweetedBy", () => {
  it("calls the retweeted_by endpoint with the key and cursor", async () => {
    const fetchMock = stubFetch([200, { users: [], next_cursor: null }]);
    await fetchRetweetedBy("secret", "123", "abc");

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://api.socialdata.tools/twitter/tweets/123/retweeted_by?cursor=abc");
    expect(init?.headers.Authorization).toBe("Bearer secret");
  });

  it("leaves out an empty cursor", async () => {
    const fetchMock = stubFetch([200, { users: [] }]);
    await fetchRetweetedBy("secret", "123", null);
    expect(String(fetchMock.mock.calls[0][0])).not.toContain("cursor");
  });

  it.each([
    [404, "post_not_found"],
    [429, "rate_limited"],
  ] as const)("turns %i into %s", async (status, code) => {
    stubFetch([status, { status: "error", message: "x" }]);
    await expect(fetchRetweetedBy("k", "1", null)).rejects.toEqual(new LookupError(code));
  });

  it.each([401, 402, 500])("throws a plain error for %i", async (status) => {
    stubFetch([status, { status: "error", message: "nope" }]);
    const err = await fetchRetweetedBy("k", "1", null).catch((e) => e);
    expect(err).not.toBeInstanceOf(LookupError);
    expect(err.message).toContain(String(status));
  });

  it("rejects a body without users", async () => {
    stubFetch([200, { message: "odd" }]);
    await expect(fetchRetweetedBy("k", "1", null)).rejects.toThrow(/users/);
  });
});

describe("toProfile", () => {
  it("maps a SocialData user to a profile", () => {
    expect(toProfile(user(1))).toEqual({
      id: "101",
      name: "User 1",
      handle: "user1",
      profileUrl: "https://x.com/user1",
      avatarUrl: "https://pbs.twimg.com/profile_images/1/a_400x400.jpg",
      avatarColor: expect.stringMatching(/^#/),
      followers: 101,
      following: 51,
      tweets: 1001,
      recentMedia: [],
    });
  });

  it("uses initials for avatars off X's image CDN", () => {
    const p = toProfile(user(1, { profile_image_url_https: "https://abs.twimg.com/default_profile_normal.png" }));
    expect(p.avatarUrl).toBeUndefined();
    expect(toProfile(user(1, { profile_image_url_https: null })).avatarUrl).toBeUndefined();
  });

  it("falls back to the handle when the name is empty", () => {
    expect(toProfile(user(1, { name: "" })).name).toBe("user1");
  });
});

describe("cursors", () => {
  it("round-trip", () => {
    for (const c of [{ upstream: null, offset: 9 }, { upstream: "DAAC:x/y+z==", offset: 0 }]) {
      expect(decodeCursor(encodeCursor(c))).toEqual(c);
    }
  });

  it.each([null, "", "garbage", encodeCursor({ upstream: null, offset: -1 }), btoa("[1,2]")])(
    "treat %j as the start",
    (value) => {
      expect(decodeCursor(value)).toEqual({ upstream: null, offset: 0 });
    },
  );
});

describe("createSocialDataSource", () => {
  /** Follows nextCursor to the end, returning handles per app page. */
  async function readAll(source: ReturnType<typeof createSocialDataSource>) {
    const pages: string[][] = [];
    let cursor: string | null = null;
    do {
      const page = await source.getRetweeters(post, cursor);
      pages.push(page.profiles.map((p) => p.handle));
      cursor = page.nextCursor;
    } while (cursor !== null && pages.length < 50);
    return pages;
  }

  it(`returns ${PROFILE_PAGE_SIZE} profiles at a time`, async () => {
    stubFetch([200, { users: users(20), next_cursor: "c2" }]);
    const page = await createSocialDataSource("k").getRetweeters(post, null);
    expect(page.profiles.map((p) => p.handle)).toEqual(users(PROFILE_PAGE_SIZE).map((u) => u.screen_name));
    expect(decodeCursor(page.nextCursor)).toEqual({ upstream: null, offset: PROFILE_PAGE_SIZE });
  });

  it("serves the rest of a SocialData page, then fills from the next one", async () => {
    const fetchMock = stubFetch(
      [200, { users: users(20), next_cursor: "c2" }],
      [200, { users: users(25).slice(20), next_cursor: null }],
    );
    const pages = await readAll(createSocialDataSource("k"));

    expect(pages.map((p) => p.length)).toEqual([9, 9, 7]);
    expect(pages.flat()).toEqual(users(25).map((u) => u.screen_name));
    const calls = callsTo(fetchMock, "retweeted_by");
    expect(calls).toHaveLength(2);
    expect(calls[0]).not.toContain("cursor");
    expect(calls[1]).toContain("cursor=c2");
  });

  it("moves to the next SocialData page when a page ends exactly on a slice", async () => {
    stubFetch([200, { users: users(18), next_cursor: "c2" }], [200, { users: [user(99)], next_cursor: null }]);
    const pages = await readAll(createSocialDataSource("k"));
    expect(pages.map((p) => p.length)).toEqual([9, 9, 1]);
  });

  it("ends with an empty page when a later SocialData page is empty", async () => {
    stubFetch([200, { users: users(9), next_cursor: "c2" }], [200, { users: [], next_cursor: "c3" }]);
    const pages = await readAll(createSocialDataSource("k"));
    expect(pages.map((p) => p.length)).toEqual([9, 0]);
  });

  it("stops when SocialData repeats its cursor", async () => {
    stubFetch([200, { users: users(9), next_cursor: "c2" }], [200, { users: users(3), next_cursor: "c2" }]);
    const pages = await readAll(createSocialDataSource("k"));
    expect(pages.map((p) => p.length)).toEqual([9, 3]);
  });

  it("throws no_retweets when the first page is empty", async () => {
    stubFetch([200, { users: [], next_cursor: null }]);
    await expect(createSocialDataSource("k").getRetweeters(post, null)).rejects.toEqual(new LookupError("no_retweets"));
  });

  it("throws not_enough_retweets for fewer than 5 in total", async () => {
    stubFetch([200, { users: users(3), next_cursor: null }]);
    await expect(createSocialDataSource("k").getRetweeters(post, null)).rejects.toEqual(
      new LookupError("not_enough_retweets"),
    );
  });

  it("throws not_enough_retweets when a short first page's cursor leads to nothing", async () => {
    const fetchMock = stubFetch([200, { users: [user(1)], next_cursor: "c2" }], [200, { users: [], next_cursor: "c3" }]);
    await expect(createSocialDataSource("k").getRetweeters(post, null)).rejects.toEqual(
      new LookupError("not_enough_retweets"),
    );
    expect(callsTo(fetchMock, "retweeted_by")).toHaveLength(2);
  });

  it("throws not_enough_retweets when SocialData repeats a short page's cursor", async () => {
    stubFetch([200, { users: [user(1)], next_cursor: "c2" }], [200, { users: [user(2)], next_cursor: "c2" }]);
    await expect(createSocialDataSource("k").getRetweeters(post, null)).rejects.toEqual(
      new LookupError("not_enough_retweets"),
    );
  });

  it("reads on past short pages until the first load has 5, then pages on from there", async () => {
    const fetchMock = stubFetch(
      [200, { users: [user(0)], next_cursor: "c2" }],
      [200, { users: [user(1), user(2)], next_cursor: "c3" }],
      [200, { users: users(20).slice(3), next_cursor: null }],
    );
    const source = createSocialDataSource("k");
    const first = await source.getRetweeters(post, null);

    expect(first.profiles.map((p) => p.handle)).toEqual(users(PROFILE_PAGE_SIZE).map((u) => u.screen_name));
    expect(decodeCursor(first.nextCursor)).toEqual({ upstream: "c3", offset: PROFILE_PAGE_SIZE - 3 });
    expect(callsTo(fetchMock, "retweeted_by")).toHaveLength(3);

    const pages = await readAll(source);
    expect(pages.flat()).toEqual(users(20).map((u) => u.screen_name));
    // The first load's pages are cached, so reading again costs nothing.
    expect(callsTo(fetchMock, "retweeted_by")).toHaveLength(3);
  });

  it("allows fewer than 5 on a page that has a cursor", async () => {
    stubFetch([200, { users: users(9), next_cursor: "c2" }], [200, { users: [user(10)], next_cursor: null }]);
    expect((await readAll(createSocialDataSource("k"))).map((p) => p.length)).toEqual([9, 1]);
  });

  it("serves a repeated lookup from the cache", async () => {
    const fetchMock = stubFetch([200, { users: users(20), next_cursor: "c2" }]);
    const source = createSocialDataSource("k");
    const first = await source.getRetweeters(post, null);
    expect(await source.getRetweeters(post, null)).toEqual(first);
    expect(callsTo(fetchMock, "retweeted_by")).toHaveLength(1);
  });

  it("caches a post with no retweets", async () => {
    const fetchMock = stubFetch([200, { users: [] }]);
    const source = createSocialDataSource("k");
    await expect(source.getRetweeters(post, null)).rejects.toEqual(new LookupError("no_retweets"));
    await expect(source.getRetweeters(post, null)).rejects.toEqual(new LookupError("no_retweets"));
    expect(callsTo(fetchMock, "retweeted_by")).toHaveLength(1);
  });

  it("doesn't cache a failed call", async () => {
    const fetchMock = stubFetch([429, {}], [200, { users: users(20), next_cursor: null }]);
    const source = createSocialDataSource("k");
    await expect(source.getRetweeters(post, null)).rejects.toEqual(new LookupError("rate_limited"));
    expect((await source.getRetweeters(post, null)).profiles).toHaveLength(PROFILE_PAGE_SIZE);
    expect(callsTo(fetchMock, "retweeted_by")).toHaveLength(2);
  });
});

describe("createSocialDataSource without media", () => {
  /** Accounts whose number is in `bare` have no media posts. */
  function mediaExcept(...bare: number[]) {
    return (handle: string): [number, unknown] =>
      bare.includes(Number(handle.replace("user", ""))) ? [200, NO_MEDIA] : oneMedia(handle);
  }

  it("never sends a profile with no media posts, and fills the page from further on", async () => {
    const fetchMock = stubFetch([200, { users: users(20), next_cursor: null }], mediaExcept(1, 4, 5));
    const page = await createSocialDataSource("k").getRetweeters(post, null);

    expect(page.profiles.map((p) => p.handle)).toEqual(["user0", "user2", "user3", "user6", "user7", "user8", "user9", "user10", "user11"]);
    expect(page.profiles.every((p) => p.recentMedia.length > 0)).toBe(true);
    // The next page starts just past the last account checked.
    expect(decodeCursor(page.nextCursor)).toEqual({ upstream: null, offset: 12 });
    // Searches only for as many accounts as the page still needed: 9, then 3.
    expect(callsTo(fetchMock, "search")).toHaveLength(12);
  });

  it("reads on through SocialData's pages to fill a page", async () => {
    stubFetch(
      [200, { users: users(9), next_cursor: "c2" }],
      [200, { users: users(20).slice(9), next_cursor: null }],
      mediaExcept(0, 1, 2, 3),
    );
    const page = await createSocialDataSource("k").getRetweeters(post, null);
    expect(page.profiles.map((p) => p.handle)).toEqual(users(13).slice(4).map((u) => u.screen_name));
    expect(decodeCursor(page.nextCursor)).toEqual({ upstream: "c2", offset: 4 });
  });

  it("pages through everyone with media without repeats, then stops", async () => {
    stubFetch(
      [200, { users: users(15), next_cursor: "c2" }],
      [200, { users: users(30).slice(15), next_cursor: null }],
      mediaExcept(2, 9, 14, 15, 16, 28, 29),
    );
    const source = createSocialDataSource("k");
    const handles: string[] = [];
    let cursor: string | null = null;
    do {
      const page = await source.getRetweeters(post, cursor);
      handles.push(...page.profiles.map((p) => p.handle));
      cursor = page.nextCursor;
    } while (cursor !== null && handles.length < 100);

    const bare = new Set(["user2", "user9", "user14", "user15", "user16", "user28", "user29"]);
    expect(handles).toEqual(users(30).map((u) => u.screen_name).filter((h) => !bare.has(h)));
  });

  it("ends with an empty page when nobody further on has media", async () => {
    stubFetch([200, { users: users(14), next_cursor: null }], mediaExcept(9, 10, 11, 12, 13));
    const source = createSocialDataSource("k");
    const first = await source.getRetweeters(post, null);
    expect(first.profiles).toHaveLength(9);
    expect(await source.getRetweeters(post, first.nextCursor)).toEqual({ profiles: [], nextCursor: null });
  });

  it("throws not_enough_retweets when fewer than 5 retweeters have media", async () => {
    stubFetch([200, { users: users(12), next_cursor: null }], mediaExcept(0, 1, 2, 3, 4, 5, 6, 7));
    await expect(createSocialDataSource("k").getRetweeters(post, null)).rejects.toEqual(
      new LookupError("not_enough_retweets"),
    );
  });
});

describe("fetchMediaPosts", () => {
  it("searches the account's own media posts, newest first", async () => {
    const fetchMock = stubFetch(() => [200, { tweets: [], next_cursor: null }]);
    await fetchMediaPosts("secret", "jack", "abc");

    const url = new URL(callsTo(fetchMock, "search")[0]);
    expect(url.searchParams.get("query")).toBe("from:jack filter:media -filter:replies");
    expect(url.searchParams.get("type")).toBe("Latest");
    expect(url.searchParams.get("cursor")).toBe("abc");
  });

  it("treats a missing account as having no media", async () => {
    stubFetch(() => [404, {}]);
    expect(await fetchMediaPosts("k", "gone", null)).toEqual({ tweets: [], next_cursor: null });
  });

  it("turns 429 into rate_limited", async () => {
    stubFetch(() => [429, {}]);
    await expect(fetchMediaPosts("k", "jack", null)).rejects.toEqual(new LookupError("rate_limited"));
  });
});

describe("toMediaItem", () => {
  it("maps a photo to a 360px JPEG thumbnail and a large full image", () => {
    expect(toMediaItem(tweet(1, [photo(1, { media_url_https: "https://pbs.twimg.com/media/Abc.png" })]))).toEqual({
      id: "201",
      kind: "image",
      postUrl: "https://x.com/user0/status/301",
      placeholderColor: expect.stringMatching(/^#/),
      thumbnailUrl: "https://pbs.twimg.com/media/Abc?format=jpg&name=360x360",
      fullUrl: "https://pbs.twimg.com/media/Abc?format=png&name=large",
      videoUrl: undefined,
      width: 1200,
      height: 800,
      durationSeconds: undefined,
    });
  });

  it("picks the best MP4 up to 720p for a video", () => {
    const video = photo(2, {
      type: "video",
      video_info: {
        duration_millis: 144_277,
        variants: [
          { content_type: "application/x-mpegURL", url: "https://video.twimg.com/v/pl.m3u8" },
          { content_type: "video/mp4", bitrate: 832_000, url: "https://video.twimg.com/v/360.mp4" },
          { content_type: "video/mp4", bitrate: 10_368_000, url: "https://video.twimg.com/v/1080.mp4" },
          { content_type: "video/mp4", bitrate: 2_176_000, url: "https://video.twimg.com/v/720.mp4" },
        ],
      },
    });
    expect(toMediaItem(tweet(2, [video]))).toMatchObject({
      kind: "video",
      videoUrl: "https://video.twimg.com/v/720.mp4",
      durationSeconds: 144,
    });
  });

  it("falls back to the smallest MP4 when all are over the cap", () => {
    const variants = [
      { content_type: "video/mp4", bitrate: 9_000_000, url: "https://video.twimg.com/v/big.mp4" },
      { content_type: "video/mp4", bitrate: 5_000_000, url: "https://video.twimg.com/v/less.mp4" },
    ];
    expect(toMediaItem(tweet(3, [photo(3, { type: "video", video_info: { variants } })]))?.videoUrl).toBe(
      "https://video.twimg.com/v/less.mp4",
    );
  });

  it("shows a GIF as a video without a duration", () => {
    const gif = photo(4, {
      type: "animated_gif",
      video_info: { variants: [{ content_type: "video/mp4", bitrate: 0, url: "https://video.twimg.com/g.mp4" }] },
    });
    expect(toMediaItem(tweet(4, [gif]))).toMatchObject({ kind: "video", durationSeconds: undefined });
  });

  it("uses the first media of a post with several", () => {
    expect(toMediaItem(tweet(5, [photo(51), photo(52)]))?.id).toBe("2051");
  });

  it.each([
    ["a text post", tweet(6, null)],
    ["an empty media list", tweet(7, [])],
    ["a retweet", { ...tweet(8), retweeted_status: {} }],
    ["media off X's CDN", tweet(9, [photo(9, { media_url_https: "https://example.com/a.jpg" })])],
    ["a video with no MP4", tweet(10, [photo(10, { type: "video", video_info: { variants: [] } })])],
  ])("skips %s", (_, t) => {
    expect(toMediaItem(t)).toBeNull();
  });
});

describe("toMediaPage", () => {
  it("keeps one tile for media attached to more than one post", () => {
    const page = toMediaPage({ tweets: [tweet(1), tweet(2, [photo(1)]), tweet(3)], next_cursor: null }, null);
    expect(page.items.map((m) => m.id)).toEqual(["201", "203"]);
  });
});

describe("createSocialDataSource media", () => {
  it(`fills each card with up to ${CARD_MEDIA_COUNT} media posts, skipping text posts`, async () => {
    const fetchMock = stubFetch([200, { users: users(PROFILE_PAGE_SIZE), next_cursor: null }], (handle) => {
      if (handle === "user0") return [200, { tweets: [tweet(0, null, "user0"), ...tweets(12)], next_cursor: "m2" }];
      if (handle === "user1") return [200, { tweets: tweets(2, "user1"), next_cursor: null }];
      return oneMedia(handle);
    });
    const page = await createSocialDataSource("k").getRetweeters(post, null);

    expect(page.profiles[0].recentMedia).toHaveLength(CARD_MEDIA_COUNT);
    expect(page.profiles[0].recentMedia[0].id).toBe("200");
    expect(page.profiles[1].recentMedia.map((m) => m.postUrl)).toEqual([
      "https://x.com/user1/status/300",
      "https://x.com/user1/status/301",
    ]);
    // One search per profile: the first page already filled user0's card.
    expect(callsTo(fetchMock, "search")).toHaveLength(PROFILE_PAGE_SIZE);
  });

  it("reads a second search page to fill a card, but no more", async () => {
    const fetchMock = stubFetch([200, { users: users(5), next_cursor: null }], (handle, cursor) =>
      handle === "user0" ? [200, { tweets: tweets(3, "user0", Number(cursor ?? 0)), next_cursor: String(Number(cursor ?? 0) + 3) }] : oneMedia(handle),
    );
    const page = await createSocialDataSource("k").getRetweeters(post, null);

    expect(page.profiles[0].recentMedia).toHaveLength(6);
    expect(callsTo(fetchMock, "search").filter((u) => u.includes("user0"))).toHaveLength(2);
  });

  it("leaves out a profile whose media lookup fails", async () => {
    stubFetch([200, { users: users(6), next_cursor: null }], (handle) => (handle === "user0" ? [500, {}] : oneMedia(handle)));
    const page = await createSocialDataSource("k").getRetweeters(post, null);
    expect(page.profiles.map((p) => p.handle)).toEqual(["user1", "user2", "user3", "user4", "user5"]);
  });

  it("fails the page when a media lookup is rate limited", async () => {
    stubFetch([200, { users: users(6), next_cursor: null }], (handle) => (handle === "user3" ? [429, {}] : oneMedia(handle)));
    await expect(createSocialDataSource("k").getRetweeters(post, null)).rejects.toEqual(new LookupError("rate_limited"));
  });

  it("serves the profile dialog's first page from the card's search", async () => {
    const fetchMock = stubFetch([200, { users: users(5), next_cursor: null }], (handle) => [
      200,
      { tweets: tweets(12, handle), next_cursor: "m2" },
    ]);
    const source = createSocialDataSource("k");
    const card = (await source.getRetweeters(post, null)).profiles[0];
    const searches = callsTo(fetchMock, "search").length;

    const media = await source.getProfileMedia("USER0", null);
    expect(media.items).toEqual(card.recentMedia);
    expect(media.items).toHaveLength(MEDIA_PAGE_SIZE);
    expect(callsTo(fetchMock, "search")).toHaveLength(searches);
  });

  it(`pages the profile dialog ${MEDIA_PAGE_SIZE} at a time, then moves to the next search page`, async () => {
    // Two search pages of 12 and 9: slices of 9, 9 (3 + 6) and 3.
    const fetchMock = stubFetch((_, cursor) =>
      cursor === null
        ? [200, { tweets: tweets(12), next_cursor: "m2" }]
        : [200, { tweets: tweets(9, "user0", 12), next_cursor: null }],
    );
    const source = createSocialDataSource("k");
    const ids: string[][] = [];
    let cursor: string | null = null;
    do {
      const page = await source.getProfileMedia("user0", cursor);
      ids.push(page.items.map((m) => m.id));
      cursor = page.nextCursor;
    } while (cursor && ids.length < 10);

    expect(ids.map((p) => p.length)).toEqual([9, 9, 3]);
    expect(new Set(ids.flat()).size).toBe(21);
    // Each search page fetched once: the rest come from the cache.
    expect(callsTo(fetchMock, "search")).toHaveLength(2);
  });

  it("caches each profile's search pages, so paging again costs nothing", async () => {
    const fetchMock = stubFetch((_, cursor) =>
      cursor === null
        ? [200, { tweets: tweets(12), next_cursor: "m2" }]
        : [200, { tweets: tweets(12, "user0", 12), next_cursor: null }],
    );
    const source = createSocialDataSource("k");
    const first = await source.getProfileMedia("user0", null);
    const second = await source.getProfileMedia("user0", first.nextCursor);
    const calls = callsTo(fetchMock, "search").length;

    expect(await source.getProfileMedia("User0", null)).toEqual(first);
    expect(await source.getProfileMedia("user0", first.nextCursor)).toEqual(second);
    expect(callsTo(fetchMock, "search")).toHaveLength(calls);
  });

  it("stops paging the profile dialog on an empty search page", async () => {
    stubFetch((_, cursor) =>
      cursor === null ? [200, { tweets: tweets(4), next_cursor: "m2" }] : [200, { tweets: [], next_cursor: "m3" }],
    );
    const source = createSocialDataSource("k");
    const page = await source.getProfileMedia("user0", null);
    expect(page.items).toHaveLength(4);
    expect(page.nextCursor).toBeNull();
  });
});
