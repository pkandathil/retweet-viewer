import { describe, expect, it } from "vitest";
import { parsePostUrl } from "./post-url";

describe("parsePostUrl", () => {
  it.each([
    "https://x.com/jack/status/20",
    "http://x.com/jack/status/20",
    "x.com/jack/status/20",
    "https://twitter.com/jack/status/20",
    "https://mobile.twitter.com/jack/status/20",
    "https://www.x.com/jack/status/20/",
    "https://x.com/jack/status/20?s=46&t=abc",
    "https://x.com/jack/status/20/photo/1",
    "https://twitter.com/jack/statuses/20",
    "  https://X.COM/jack/status/20  ",
  ])("reads %s", (input) => {
    expect(parsePostUrl(input)).toEqual({ handle: "jack", statusId: "20" });
  });

  it.each([
    "",
    "not a link",
    "https://x.com/jack",
    "https://x.com/jack/status/",
    "https://x.com/jack/status/abc",
    "https://example.com/jack/status/20",
    "https://x.com.evil.com/jack/status/20",
    "https://x.com/this_handle_is_too_long/status/20",
    "ftp://x.com/jack/status/20",
  ])("rejects %j", (input) => {
    expect(parsePostUrl(input)).toBeNull();
  });
});
