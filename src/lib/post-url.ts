const HOSTS = new Set([
  "x.com",
  "www.x.com",
  "mobile.x.com",
  "twitter.com",
  "www.twitter.com",
  "mobile.twitter.com",
]);

export interface PostRef {
  handle: string;
  statusId: string;
}

/**
 * Reads a post link such as https://x.com/user/status/1870000000000000000.
 * The scheme may be left out. Returns null for anything that isn't a post link.
 */
export function parsePostUrl(input: string): PostRef | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }

  if (!HOSTS.has(url.hostname.toLowerCase())) return null;

  const match = url.pathname.match(/^\/([A-Za-z0-9_]{1,15})\/status(?:es)?\/(\d{1,20})\/?/);
  if (!match) return null;

  return { handle: match[1], statusId: match[2] };
}
