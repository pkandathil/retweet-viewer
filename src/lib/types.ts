export type MediaKind = "image" | "video";

export interface MediaItem {
  id: string;
  kind: MediaKind;
  /** Link to the post this media belongs to. */
  postUrl: string;
  /** Shown while the image loads, and as the whole tile when there is no thumbnail. */
  placeholderColor: string;
  /** Square-ish preview image. Optional so the UI works with sparse data. */
  thumbnailUrl?: string;
  /** Full-size image, or the poster frame for a video. */
  fullUrl?: string;
  /** Playable source for videos. */
  videoUrl?: string;
  /** Natural size, used for the viewer's aspect ratio. */
  width: number;
  height: number;
  /** Videos only. */
  durationSeconds?: number;
}

export interface Profile {
  id: string;
  name: string;
  /** Without the leading @. */
  handle: string;
  profileUrl: string;
  avatarUrl?: string;
  /** Background for the initials avatar when there is no image. */
  avatarColor: string;
  followers: number;
  following: number;
  tweets: number;
  /** The newest few media posts, shown on the card (up to 9). */
  recentMedia: MediaItem[];
}

export interface RetweetersPage {
  profiles: Profile[];
  nextCursor: string | null;
}

export interface MediaPage {
  items: MediaItem[];
  /** Total number of media posts this profile has, when the source knows it. */
  total?: number;
  nextCursor: string | null;
}

export type LookupErrorCode =
  | "invalid_url"
  | "post_not_found"
  | "no_retweets"
  | "not_enough_retweets"
  | "rate_limited"
  | "unknown";

export class LookupError extends Error {
  constructor(public readonly code: LookupErrorCode) {
    super(code);
    this.name = "LookupError";
  }
}

/** The minimum number of retweeters needed before results are shown. */
export const MIN_RETWEETERS = 5;
