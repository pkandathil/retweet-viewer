/**
 * Retweeter data from SocialData (https://docs.socialdata.tools). Server only:
 * it needs the API key.
 */
import { createLogger, short, since } from "./logger";
import { PLACEHOLDER_COLORS, seededRandom } from "./mock/data";
import { MEDIA_PAGE_SIZE, PROFILE_PAGE_SIZE, type RetweetersSource } from "./source";
import { TtlCache } from "./ttl-cache";
import { LookupError, MIN_RETWEETERS, type MediaItem, type MediaPage, type Profile, type RetweetersPage } from "./types";

export const SOCIALDATA_BASE_URL = "https://api.socialdata.tools";
export const RETWEETERS_CACHE_TTL_MS = 60 * 60 * 1000;
export const MEDIA_CACHE_TTL_MS = 60 * 60 * 1000;
/** Media posts shown on each profile card, and in each page of the profile dialog. */
export const CARD_MEDIA_COUNT = MEDIA_PAGE_SIZE;
/** Search pages read at most to fill one page of media, so a quiet account costs little. */
const MEDIA_MAX_SEARCH_PAGES = 2;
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

/** The fields we use from a tweet's `entities.media` entry. */
export interface SocialDataMedia {
  id_str: string;
  type: "photo" | "video" | "animated_gif";
  /** pbs.twimg.com image: the photo, or a video's poster frame. */
  media_url_https: string;
  original_info?: { width: number; height: number } | null;
  video_info?: {
    duration_millis?: number;
    variants: Array<{ content_type: string; url: string; bitrate?: number }>;
  } | null;
}

export interface SocialDataTweet {
  id_str: string;
  user: { screen_name: string };
  entities?: { media?: SocialDataMedia[] | null } | null;
  extended_entities?: { media?: SocialDataMedia[] | null } | null;
  retweeted_status?: unknown;
}

export interface SocialDataSearchResponse {
  tweets: SocialDataTweet[];
  next_cursor?: string | null;
}

/**
 * GET a SocialData path. A 404 returns what `onNotFound` returns (or throws),
 * 429 throws LookupError("rate_limited"), and anything else that isn't 2xx
 * throws a plain Error.
 */
async function socialDataGet<T>(apiKey: string, url: URL, onNotFound: () => T): Promise<{ status: number; body: T }> {
  const start = performance.now();
  log.debug({ path: url.pathname, cursor: short(url.searchParams.get("cursor")) }, "request");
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
  if (!res.ok) log.debug({ path: url.pathname, status: res.status, ms: since(start) }, "response");

  if (res.status === 404) return { status: res.status, body: onNotFound() };
  if (res.status === 429) throw new LookupError("rate_limited");
  if (!res.ok) {
    // 401 bad key, 402 out of credit, 5xx on their side: the person can't fix these.
    const detail = await res.text().catch(() => "");
    throw new Error(`SocialData responded ${res.status}: ${detail.slice(0, 200)}`);
  }
  return { status: res.status, body: (await res.json()) as T };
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
  const { status, body } = await socialDataGet<SocialDataRetweetersResponse>(apiKey, url, () => {
    throw new LookupError("post_not_found");
  });
  if (!Array.isArray(body?.users)) throw new Error("SocialData response has no users array");
  log.debug(
    { status, users: body.users.length, next_cursor: short(body.next_cursor) ?? null, ms: since(start) },
    "response",
  );
  return body;
}

/**
 * The newest media posts by `handle`: GET /twitter/search with
 * `from:<handle> filter:media`, newest first. SocialData has no media-tab or
 * multi-user endpoint, and a combined `(from:a OR from:b)` search lets busy
 * accounts crowd out quiet ones, so this runs once per profile. Replies and
 * retweets are left out. ~20 tweets a page, billed per tweet.
 */
export async function fetchMediaPosts(
  apiKey: string,
  handle: string,
  cursor: string | null,
): Promise<SocialDataSearchResponse> {
  const url = new URL("/twitter/search", SOCIALDATA_BASE_URL);
  url.searchParams.set("query", `from:${handle} filter:media -filter:replies`);
  url.searchParams.set("type", "Latest");
  if (cursor) url.searchParams.set("cursor", cursor);

  const start = performance.now();
  // A 404 would be an account that's gone: show it as having no media.
  const { status, body } = await socialDataGet<SocialDataSearchResponse>(apiKey, url, () => ({
    tweets: [],
    next_cursor: null,
  }));
  if (!Array.isArray(body?.tweets)) throw new Error("SocialData response has no tweets array");
  log.debug(
    { status, handle, tweets: body.tweets.length, next_cursor: short(body.next_cursor) ?? null, ms: since(start) },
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
    // The retweeters endpoint has no media: the source fills this in.
    recentMedia: [],
  };
}

/**
 * A pbs.twimg.com image at one of X's named sizes. `360x360` is a center crop
 * (~15 KB) for tiles; `large` fits within 2048px for the viewer.
 */
function imageAt(url: string, name: "360x360" | "large"): string | undefined {
  try {
    const u = new URL(url);
    if (u.hostname !== "pbs.twimg.com") return undefined;
    const ext = u.pathname.match(/\.(\w+)$/)?.[1] ?? "jpg";
    // Tiles are always JPEG: a PNG poster frame is several times bigger.
    const format = name === "large" ? ext : "jpg";
    return `${u.origin}${u.pathname.replace(/\.\w+$/, "")}?format=${format}&name=${name}`;
  } catch {
    return undefined;
  }
}

/** Bitrate cap for the viewer's MP4: 720p, not the multi-megabit 1080p. */
const MAX_VIDEO_BITRATE = 2_500_000;

/** The best MP4 under the cap, else the smallest. (The HLS playlist needs a player library.) */
function videoUrlOf(media: SocialDataMedia): string | undefined {
  const mp4s = (media.video_info?.variants ?? [])
    .filter((v) => v.content_type === "video/mp4" && v.url.startsWith("https://video.twimg.com/"))
    .sort((a, b) => (a.bitrate ?? 0) - (b.bitrate ?? 0));
  const fits = mp4s.filter((v) => (v.bitrate ?? 0) <= MAX_VIDEO_BITRATE);
  return (fits.at(-1) ?? mp4s[0])?.url;
}

/**
 * One tile per post: its first photo or video. Null for a post with no
 * usable media (text only, a retweet, or media off X's CDN).
 */
export function toMediaItem(tweet: SocialDataTweet): MediaItem | null {
  if (tweet.retweeted_status) return null;
  const media = (tweet.extended_entities?.media ?? tweet.entities?.media ?? []).find((m) =>
    ["photo", "video", "animated_gif"].includes(m.type),
  );
  if (!media) return null;
  const thumbnailUrl = imageAt(media.media_url_https, "360x360");
  if (!thumbnailUrl) return null;

  const isVideo = media.type !== "photo";
  const videoUrl = isVideo ? videoUrlOf(media) : undefined;
  if (isVideo && !videoUrl) return null;

  const rand = seededRandom(media.id_str);
  const duration = media.video_info?.duration_millis;
  return {
    id: media.id_str,
    kind: isVideo ? "video" : "image",
    postUrl: `https://x.com/${tweet.user.screen_name}/status/${tweet.id_str}`,
    placeholderColor: PLACEHOLDER_COLORS[Math.floor(rand() * PLACEHOLDER_COLORS.length)],
    thumbnailUrl,
    fullUrl: imageAt(media.media_url_https, "large"),
    videoUrl,
    width: media.original_info?.width || 1,
    height: media.original_info?.height || 1,
    // GIFs loop silently, so no duration badge.
    durationSeconds: media.type === "video" && duration ? Math.round(duration / 1000) : undefined,
  };
}

/** The next search cursor, or null on an empty page or a cursor that doesn't move. */
function nextSearchCursor(raw: SocialDataSearchResponse, cursor: string | null): string | null {
  return raw.next_cursor && raw.tweets.length > 0 && raw.next_cursor !== cursor ? raw.next_cursor : null;
}

export function toMediaPage(raw: SocialDataSearchResponse, cursor: string | null): MediaPage {
  const items = raw.tweets.map(toMediaItem).filter((m): m is MediaItem => m !== null);
  // Search gives no count of an account's media posts, so there's no total.
  return { items, nextCursor: nextSearchCursor(raw, cursor) };
}

/**
 * Where the app is in a list: a SocialData page (null for the first) and how
 * many of its entries (retweeters, or media items) have been sent already.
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

/** SocialData's next cursor, or null on an empty page or a cursor that doesn't move, so paging always ends. */
function nextRetweetersCursor(raw: SocialDataRetweetersResponse, upstream: string | null): string | null {
  return raw.next_cursor && raw.users.length > 0 && raw.next_cursor !== upstream ? raw.next_cursor : null;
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
  const upstreamNext = nextRetweetersCursor(raw, at.upstream);
  const end = at.offset + pageSize;
  const profiles = users.slice(at.offset, end).map(toProfile);
  const next: RetweetersCursor | null =
    end < users.length ? { upstream: at.upstream, offset: end } : upstreamNext ? { upstream: upstreamNext, offset: 0 } : null;
  return { profiles, nextCursor: next && encodeCursor(next) };
}

export interface SocialDataCaches {
  /** Raw retweeters pages, by post and SocialData cursor. */
  retweeters?: TtlCache<SocialDataRetweetersResponse>;
  /** Raw media search pages, by handle and SocialData cursor. */
  media?: TtlCache<SocialDataSearchResponse>;
}

export function createSocialDataSource(apiKey: string, caches: SocialDataCaches = {}): RetweetersSource {
  const retweetersCache =
    caches.retweeters ?? new TtlCache<SocialDataRetweetersResponse>({ ttlMs: RETWEETERS_CACHE_TTL_MS, maxEntries: 1000 });
  const mediaCache =
    caches.media ?? new TtlCache<SocialDataSearchResponse>({ ttlMs: MEDIA_CACHE_TTL_MS, maxEntries: 2000 });

  /**
   * One SocialData media search page, cached by handle and cursor. Every card
   * and dialog page is cut from these, so paging through a profile's media
   * only calls SocialData when a cached page runs out.
   */
  async function searchPage(handle: string, cursor: string | null): Promise<MediaPage> {
    // Handles are case-insensitive on X.
    const key = `${handle.toLowerCase()}:${cursor ?? ""}`;
    let missed = false;
    const raw = await mediaCache.getOrLoad(key, () => {
      missed = true;
      return fetchMediaPosts(apiKey, handle, cursor);
    });
    log.debug({ key: short(key, 40), entries: mediaCache.size }, missed ? "media cache miss" : "media cache hit");
    return toMediaPage(raw, cursor);
  }

  /**
   * The next MEDIA_PAGE_SIZE media posts from `cursor`, taken from cached
   * search pages: the rest of the current one, then the next ones. Reads at
   * most MEDIA_MAX_SEARCH_PAGES search pages, so a page can come up short.
   */
  async function getProfileMedia(handle: string, cursor: string | null): Promise<MediaPage> {
    let at = decodeCursor(cursor);
    const items: MediaItem[] = [];
    for (let read = 0; read < MEDIA_MAX_SEARCH_PAGES; read++) {
      const page = await searchPage(handle, at.upstream);
      const end = at.offset + (MEDIA_PAGE_SIZE - items.length);
      items.push(...page.items.slice(at.offset, end));
      if (end < page.items.length) return { items, nextCursor: encodeCursor({ upstream: at.upstream, offset: end }) };
      if (page.nextCursor === null) return { items, nextCursor: null };
      at = { upstream: page.nextCursor, offset: 0 };
      if (items.length >= MEDIA_PAGE_SIZE) break;
    }
    return { items, nextCursor: encodeCursor(at) };
  }

  /** A card's media: the dialog's first page. A failure leaves the card without media. */
  async function recentMedia(handle: string): Promise<MediaItem[]> {
    try {
      return (await getProfileMedia(handle, null)).items;
    } catch (err) {
      log.warn({ handle, err }, "media lookup failed");
      return [];
    }
  }

  /** One SocialData retweeters page, cached by post and cursor. A post with no retweets is cached too. */
  async function retweetersPage(statusId: string, upstream: string | null): Promise<SocialDataRetweetersResponse> {
    const key = `${statusId}:${upstream ?? ""}`;
    let missed = false;
    const raw = await retweetersCache.getOrLoad(key, () => {
      missed = true;
      return fetchRetweetedBy(apiKey, statusId, upstream);
    });
    log.debug({ key: short(key, 40), entries: retweetersCache.size }, missed ? "cache miss" : "cache hit");
    return raw;
  }

  return {
    async getRetweeters(post, cursor) {
      let at = decodeCursor(cursor);
      let raw: SocialDataRetweetersResponse;
      // Users from earlier SocialData pages that go at the top of this app page.
      const lead: SocialDataUser[] = [];

      if (at.upstream === null && at.offset === 0) {
        // A first load shows at least MIN_RETWEETERS profiles, or none. SocialData
        // can send a short page with a cursor to more, so read on until there are
        // enough. Each page read on has at least one user, so this ends within
        // MIN_RETWEETERS reads.
        raw = await retweetersPage(post.statusId, null);
        let next = nextRetweetersCursor(raw, null);
        while (lead.length + raw.users.length < MIN_RETWEETERS && next !== null) {
          lead.push(...raw.users);
          at = { upstream: next, offset: 0 };
          raw = await retweetersPage(post.statusId, next);
          next = nextRetweetersCursor(raw, at.upstream);
        }
        const total = lead.length + raw.users.length;
        if (total === 0) throw new LookupError("no_retweets");
        if (total < MIN_RETWEETERS) throw new LookupError("not_enough_retweets");
      } else {
        raw = await retweetersPage(post.statusId, at.upstream);
      }

      const rest = toRetweetersPage(raw, at, PROFILE_PAGE_SIZE - lead.length);
      const page: RetweetersPage = { profiles: [...lead.map(toProfile), ...rest.profiles], nextCursor: rest.nextCursor };
      log.debug(
        {
          from: at.offset,
          sent: page.profiles.length,
          of: raw.users.length,
          next: page.nextCursor === null ? "end" : at.offset + rest.profiles.length < raw.users.length ? "same page" : "next page",
        },
        "slice",
      );

      // The retweeters endpoint has no media: look it up for this page's
      // profiles only, all at once.
      const start = performance.now();
      const media = await Promise.all(page.profiles.map((p) => recentMedia(p.handle)));
      log.debug({ profiles: page.profiles.length, ms: since(start) }, "card media");
      return { ...page, profiles: page.profiles.map((p, i) => ({ ...p, recentMedia: media[i] })) };
    },

    getProfileMedia,
  };
}
