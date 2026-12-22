import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { GET } from "./route";

function get(handle: string, query = "") {
  return GET(new NextRequest(`http://localhost/api/profiles/${handle}/media?${query}`), {
    params: Promise.resolve({ handle }),
  });
}

describe("GET /api/profiles/[handle]/media", () => {
  it("returns a page of media with the total", async () => {
    const res = await get("jack");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.items.length).toBeGreaterThan(0);
    expect(body.total).toBeGreaterThanOrEqual(body.items.length);
  });

  it("follows the cursor", async () => {
    const first = await (await get("jack")).json();
    if (!first.nextCursor) return;
    const second = await (await get("jack", `cursor=${first.nextCursor}`)).json();
    expect(second.items[0].id).not.toBe(first.items[0].id);
  });

  it.each(["bad handle", "has-dash", "a_handle_that_is_too_long"])("rejects the handle %j", async (handle) => {
    const res = await get(handle);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "invalid_url" });
  });
});
