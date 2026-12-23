/**
 * Retweeter data from SocialData (https://docs.socialdata.tools). Server only:
 * it needs the API key.
 */
import { createLogger, short, since } from "./logger";
import { PLACEHOLDER_COLORS, seededRandom } from "./mock/data";
import { PROFILE_PAGE_SIZE, type RetweetersSource } from "./source";
import { TtlCache } from "./ttl-cache";
import { LookupError, MIN_RETWEETERS, type Profile, type RetweetersPage } from "./types";

export const SOCIALDATA_BASE_URL = "https://api.socialdata.tools";
export const RETWEETERS_CACHE_TTL_MS = 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 15_000;

const log = createLogger("socialdata");

/** The fields we use from SocialData's (Twitter-style) user object. */
export interface SocialDataUser {
  id_str: string;
  name: string;
  screen_name: string;
  profile_image_url_https?: string | null;
  followers_count: number;
  friends_count: number;
  statuses_count: number;
}

export interface SocialDataRetweetersResponse {
  users: SocialDataUser[];
  next_cursor?: string | null;
}

/**
 * GET /twitter/tweets/:id/retweeted_by. Throws LookupError for a missing post
 * (404) and rate limiting (429), and a plain Error for anything else.
 */
export async function fetchRetweetedBy(
  apiKey: string,
  tweetId: string,
  cursor: string | null,
): Promise<SocialDataRetweetersResponse> {
  const url = new URL(`/twitter/tweets/${encodeURIComponent(tweetId)}/retweeted_by`, SOCIALDATA_BASE_URL);
  if (cursor) url.searchParams.set("cursor", cursor);

  const start = performance.now();
  log.debug({ path: url.pathname, cursor: short(cursor) }, "request");
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    log.debug({ path: url.pathname, ms: since(start), err }, "request failed");
    throw err;
  }
  if (!res.ok) log.debug({ status: res.status, ms: since(start) }, "response");

  if (res.status === 404) throw new LookupError("post_not_found");
  if (res.status === 429) throw new LookupError("rate_limited");
  if (!res.ok) {
    // 401 bad key, 402 out of credit, 5xx on their side: the person can't fix these.
    const detail = await res.text().catch(() => "");
    throw new Error(`SocialData responded ${res.status}: ${detail.slice(0, 200)}`);
  }

  const body = (await res.json()) as SocialDataRetweetersResponse;
  if (!Array.isArray(body?.users)) throw new Error("SocialData response has no users array");
  log.debug(
    { status: res.status, users: body.users.length, next_cursor: short(body.next_cursor) ?? null, ms: since(start) },
    "response",
  );
  return body;
}

/** Only X's image CDN is allowed by next.config.ts; other avatars fall back to initials. */
function avatarUrlOf(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  try {
    if (new URL(url).hostname !== "pbs.twimg.com") return undefined;
  } catch {
    return undefined;
  }
  // The API gives the 48px "_normal" size; cards show up to 80px.
  return url.replace(/_normal(\.\w+)$/, "_400x400$1");
}

export function toProfile(user: SocialDataUser): Profile {
  const rand = seededRandom(user.id_str);
  return {
    id: user.id_str,
    name: user.name || user.screen_name,
    handle: user.screen_name,
    profileUrl: `https://x.com/${user.screen_name}`,
    avatarUrl: avatarUrlOf(user.profile_image_url_https),
    avatarColor: PLACEHOLDER_COLORS[Math.floor(rand() * PLACEHOLDER_COLORS.length)],
    followers: user.followers_count ?? 0,
    following: user.friends_count ?? 0,
    tweets: user.statuses_count ?? 0,
    // The retweeters endpoint doesn't include media.
    recentMedia: [],
  };
}

/**
 * Where the app is in the retweeter list: a SocialData page (null for the
 * first) and how many of its users have been sent already.
 */
export interface RetweetersCursor {
  upstream: string | null;
  offset: number;
}

/** Opaque to the browser: base64url of the JSON. */
export function encodeCursor(cursor: RetweetersCursor): string {
  return Buffer.from(JSON.stringify([cursor.upstream, cursor.offset])).toString("base64url");
}

/** A missing or unreadable cursor means the start of the list. */
export function decodeCursor(value: string | null): RetweetersCursor {
  if (!value) return { upstream: null, offset: 0 };
  try {
    const [upstream, offset] = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    if ((upstream === null || (typeof upstream === "string" && upstream)) && Number.isInteger(offset) && offset >= 0) {
      return { upstream, offset };
    }
  } catch {}
  return { upstream: null, offset: 0 };
}

/**
 * Cuts one app page of `pageSize` profiles out of a SocialData page. The next
 * cursor stays on the same SocialData page until it runs out, then moves to
 * SocialData's next page.
 */
export function toRetweetersPage(
  raw: SocialDataRetweetersResponse,
  at: RetweetersCursor,
  pageSize = PROFILE_PAGE_SIZE,
): RetweetersPage {
  const users = raw.users;
  // Stop on an empty page or a cursor that doesn't move, so paging always ends.
  const upstreamNext = raw.next_cursor && users.length > 0 && raw.next_cursor !== at.upstream ? raw.next_cursor : null;

  if (at.upstream === null && at.offset === 0) {
    if (users.length === 0) throw new LookupError("no_retweets");
    if (upstreamNext === null && users.length < MIN_RETWEETERS) throw new LookupError("not_enough_retweets");
  }

  const end = at.offset + pageSize;
  const profiles = users.slice(at.offset, end).map(toProfile);
  const next: RetweetersCursor | null =
    end < users.length ? { upstream: at.upstream, offset: end } : upstreamNext ? { upstream: upstreamNext, offset: 0 } : null;
  return { profiles, nextCursor: next && encodeCursor(next) };
}

export function createSocialDataSource(
  apiKey: string,
  cache = new TtlCache<SocialDataRetweetersResponse>({ ttlMs: RETWEETERS_CACHE_TTL_MS, maxEntries: 1000 }),
): RetweetersSource {
  return {
    async getRetweeters(post, cursor) {
      const at = decodeCursor(cursor);
      // Cache the raw API response per SocialData page: later slices of it are
      // free, and a post with no retweets is cached too.
      const key = `${post.statusId}:${at.upstream ?? ""}`;
      let missed = false;
      const raw = await cache.getOrLoad(key, () => {
        missed = true;
        return fetchRetweetedBy(apiKey, post.statusId, at.upstream);
      });
      log.debug({ key: short(key, 40), entries: cache.size }, missed ? "cache miss" : "cache hit");

      const page = toRetweetersPage(raw, at);
      log.debug(
        {
          from: at.offset,
          sent: page.profiles.length,
          of: raw.users.length,
          next: page.nextCursor === null ? "end" : at.offset + page.profiles.length < raw.users.length ? "same page" : "next page",
        },
        "slice",
      );
      return page;
    },

    async getProfileMedia() {
      // Not wired to SocialData yet.
      return { items: [], total: 0, nextCursor: null };
    },
  };
}
