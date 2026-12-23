import type { LookupErrorCode } from "./types";

export interface ErrorCopy {
  title: string;
  body: string;
}

export const ERROR_COPY: Record<LookupErrorCode, ErrorCopy> = {
  invalid_url: {
    title: "That isn\u2019t a post link",
    body: "Paste the full URL of a post, like x.com/username/status/1870000000000000000.",
  },
  post_not_found: {
    title: "Post not found",
    body: "This post doesn\u2019t exist or isn\u2019t public. It may have been deleted, or the account may be protected.",
  },
  no_retweets: {
    title: "No retweets yet",
    body: "Nobody has reposted this post so far. Check back later or try another post.",
  },
  not_enough_retweets: {
    title: "Not enough retweets",
    body: "We need at least 5 profiles that reposted this post and have posted photos or videos to show results.",
  },
  rate_limited: {
    title: "Too many requests",
    body: "X is limiting how often we can look this up. Wait a few minutes and try again.",
  },
  unknown: {
    title: "Something went wrong",
    body: "We couldn\u2019t look up this post. Try again in a moment.",
  },
};

export const ERROR_STATUS: Record<LookupErrorCode, number> = {
  invalid_url: 400,
  post_not_found: 404,
  no_retweets: 404,
  not_enough_retweets: 422,
  rate_limited: 429,
  unknown: 500,
};

export function isLookupErrorCode(value: unknown): value is LookupErrorCode {
  return typeof value === "string" && value in ERROR_COPY;
}
