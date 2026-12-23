import { describe, expect, it, vi } from "vitest";
import { TtlCache } from "./ttl-cache";

function setup(maxEntries = 10) {
  let time = 0;
  const cache = new TtlCache<string>({ ttlMs: 1000, maxEntries, now: () => time });
  return { cache, advance: (ms: number) => (time += ms) };
}

describe("TtlCache", () => {
  it("loads once and serves the cached value until it expires", async () => {
    const { cache, advance } = setup();
    const load = vi.fn().mockResolvedValueOnce("first").mockResolvedValueOnce("second");

    expect(await cache.getOrLoad("k", load)).toBe("first");
    advance(999);
    expect(await cache.getOrLoad("k", load)).toBe("first");
    expect(load).toHaveBeenCalledTimes(1);

    advance(1);
    expect(await cache.getOrLoad("k", load)).toBe("second");
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("keeps keys apart", async () => {
    const { cache } = setup();
    expect(await cache.getOrLoad("a", async () => "A")).toBe("A");
    expect(await cache.getOrLoad("b", async () => "B")).toBe("B");
  });

  it("shares one load between concurrent calls", async () => {
    const { cache } = setup();
    const load = vi.fn(async () => "v");
    const [a, b] = await Promise.all([cache.getOrLoad("k", load), cache.getOrLoad("k", load)]);
    expect([a, b]).toEqual(["v", "v"]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("doesn't keep a failed load", async () => {
    const { cache } = setup();
    await expect(cache.getOrLoad("k", () => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
    expect(cache.size).toBe(0);
    expect(await cache.getOrLoad("k", async () => "ok")).toBe("ok");
  });

  it("drops the least recently used entry past maxEntries", async () => {
    const { cache } = setup(2);
    await cache.getOrLoad("a", async () => "A");
    await cache.getOrLoad("b", async () => "B");
    await cache.getOrLoad("a", async () => "unused"); // touch a, so b is oldest
    await cache.getOrLoad("c", async () => "C");

    const load = vi.fn(async () => "B2");
    expect(await cache.getOrLoad("a", async () => "A2")).toBe("A");
    expect(await cache.getOrLoad("b", load)).toBe("B2");
  });
});
