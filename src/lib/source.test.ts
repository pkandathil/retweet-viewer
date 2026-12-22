import { describe, expect, it } from "vitest";
import { MEDIA_PAGE_SIZE, mockSource, PROFILE_PAGE_SIZE } from "./source";
import { LookupError } from "./types";

const post = { handle: "jack", statusId: "1870000000000000000" };

describe("mockSource.getRetweeters", () => {
  it("returns the first page and a cursor", async () => {
    const page = await mockSource.getRetweeters(post, null);
    expect(page.profiles).toHaveLength(PROFILE_PAGE_SIZE);
    expect(page.nextCursor).toBe(String(PROFILE_PAGE_SIZE));
  });

  it("pages through every profile without repeats, then stops", async () => {
    const ids: string[] = [];
    let cursor: string | null = null;
    do {
      const page = await mockSource.getRetweeters(post, cursor);
      ids.push(...page.profiles.map((p) => p.id));
      cursor = page.nextCursor;
    } while (cursor !== null);

    expect(ids.length).toBeGreaterThanOrEqual(14);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("returns the same data for the same post", async () => {
    expect(await mockSource.getRetweeters(post, null)).toEqual(await mockSource.getRetweeters(post, null));
  });

  it.each([
    ["1", "no_retweets"],
    ["2", "not_enough_retweets"],
    ["3", "rate_limited"],
  ])("status %s throws %s", async (statusId, code) => {
    await expect(mockSource.getRetweeters({ handle: "jack", statusId }, null)).rejects.toEqual(new LookupError(code as never));
  });
});

describe("mockSource.getProfileMedia", () => {
  it("pages through media up to the total", async () => {
    const first = await mockSource.getProfileMedia("jack", null);
    expect(first.items.length).toBeLessThanOrEqual(MEDIA_PAGE_SIZE);

    let count = first.items.length;
    let cursor = first.nextCursor;
    while (cursor) {
      const next = await mockSource.getProfileMedia("jack", cursor);
      count += next.items.length;
      cursor = next.nextCursor;
    }
    expect(count).toBe(first.total);
  });

  it("starts with the same media the profile card shows", async () => {
    const { profiles } = await mockSource.getRetweeters(post, null);
    const card = profiles[0];
    const media = await mockSource.getProfileMedia(card.handle, null);
    expect(media.items.slice(0, card.recentMedia.length)).toEqual(card.recentMedia);
  });
});
