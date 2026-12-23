/**
 * Where retweeter data comes from. The mock source here needs no key and also
 * runs in the browser (Storybook). The real one is in socialdata.ts, and the
 * API routes pick between them with `getSource()` in get-source.ts.
 */
import { mockMediaPage, mockMediaTotal, mockProfile, seededRandom } from "./mock/data";
import type { PostRef } from "./post-url";
import { LookupError, MIN_RETWEETERS, type MediaPage, type RetweetersPage } from "./types";

export const PROFILE_PAGE_SIZE = 9;
/** Media posts per card, and per page of the profile dialog. */
export const MEDIA_PAGE_SIZE = 9;

export interface RetweetersSource {
  /** Throws LookupError for the cases the UI explains to people. */
  getRetweeters(post: PostRef, cursor: string | null): Promise<RetweetersPage>;
  getProfileMedia(handle: string, cursor: string | null): Promise<MediaPage>;
}

function offsetFrom(cursor: string | null): number {
  const n = cursor ? Number.parseInt(cursor, 10) : 0;
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * Status ids that trigger each error, so every state can be tried in the app:
 *   x.com/any/status/1 → no retweets
 *   x.com/any/status/2 → not enough retweets
 *   x.com/any/status/3 → rate limited
 * Every other post gets 14–40 deterministic fake retweeters.
 */
export const MOCK_ERROR_IDS = { "1": "no_retweets", "2": "not_enough_retweets", "3": "rate_limited" } as const;

export const mockSource: RetweetersSource = {
  async getRetweeters(post, cursor) {
    const forced = MOCK_ERROR_IDS[post.statusId as keyof typeof MOCK_ERROR_IDS];
    if (forced) throw new LookupError(forced);

    const total = 14 + Math.floor(seededRandom(post.statusId)() * 27);
    if (total === 0) throw new LookupError("no_retweets");
    if (total < MIN_RETWEETERS) throw new LookupError("not_enough_retweets");

    const offset = offsetFrom(cursor);
    const end = Math.min(total, offset + PROFILE_PAGE_SIZE);
    const profiles = [];
    for (let i = offset; i < end; i++) profiles.push(mockProfile(post.statusId, i));
    return { profiles, nextCursor: end < total ? String(end) : null };
  },

  async getProfileMedia(handle, cursor) {
    const offset = offsetFrom(cursor);
    const total = mockMediaTotal(handle);
    const items = mockMediaPage(handle, offset, MEDIA_PAGE_SIZE);
    const end = offset + items.length;
    return { items, total, nextCursor: end < total ? String(end) : null };
  },
};
