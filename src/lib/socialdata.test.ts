import { afterEach, describe, expect, it, vi } from "vitest";
import { createSocialDataSource, decodeCursor, encodeCursor, fetchRetweetedBy, toProfile, type SocialDataUser } from "./socialdata";
import { PROFILE_PAGE_SIZE } from "./source";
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

function stubFetch(...responses: Array<[number, unknown]>) {
  const fetchMock = vi.fn();
  for (const [status, body] of responses) {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
  }
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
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
    expect(init.headers.Authorization).toBe("Bearer secret");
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

  it("serves the rest of a SocialData page before fetching the next one", async () => {
    const fetchMock = stubFetch(
      [200, { users: users(20), next_cursor: "c2" }],
      [200, { users: users(25).slice(20), next_cursor: null }],
    );
    const pages = await readAll(createSocialDataSource("k"));

    expect(pages.map((p) => p.length)).toEqual([9, 9, 2, 5]);
    expect(pages.flat()).toEqual(users(25).map((u) => u.screen_name));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0][0])).not.toContain("cursor");
    expect(String(fetchMock.mock.calls[1][0])).toContain("cursor=c2");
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

  it("serves a repeated lookup from the cache", async () => {
    const fetchMock = stubFetch([200, { users: users(20), next_cursor: "c2" }]);
    const source = createSocialDataSource("k");
    const first = await source.getRetweeters(post, null);
    expect(await source.getRetweeters(post, null)).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("caches a post with no retweets", async () => {
    const fetchMock = stubFetch([200, { users: [] }]);
    const source = createSocialDataSource("k");
    await expect(source.getRetweeters(post, null)).rejects.toEqual(new LookupError("no_retweets"));
    await expect(source.getRetweeters(post, null)).rejects.toEqual(new LookupError("no_retweets"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("doesn't cache a failed call", async () => {
    const fetchMock = stubFetch([429, {}], [200, { users: users(20), next_cursor: null }]);
    const source = createSocialDataSource("k");
    await expect(source.getRetweeters(post, null)).rejects.toEqual(new LookupError("rate_limited"));
    expect((await source.getRetweeters(post, null)).profiles).toHaveLength(PROFILE_PAGE_SIZE);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
