import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { GET } from "./route";

function get(query: string) {
  return GET(new NextRequest(`http://localhost/api/retweeters?${query}`));
}

describe("GET /api/retweeters", () => {
  it("returns a page of profiles", async () => {
    const res = await get(`url=${encodeURIComponent("https://x.com/a/status/1870000000000000000")}`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.profiles.length).toBeGreaterThan(0);
    expect(body.nextCursor).not.toBeNull();
  });

  it.each([
    ["", 400, "invalid_url"],
    ["url=not-a-link", 400, "invalid_url"],
    ["url=x.com/a/status/1", 404, "no_retweets"],
    ["url=x.com/a/status/2", 422, "not_enough_retweets"],
    ["url=x.com/a/status/3", 429, "rate_limited"],
  ])("%j → %i %s", async (query, status, error) => {
    const res = await get(query);
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error });
  });
});
