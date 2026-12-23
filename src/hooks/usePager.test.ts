import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { deferred } from "@/test/deferred";
import { LookupError } from "@/lib/types";
import { usePager, type Page } from "./usePager";

describe("usePager", () => {
  it("starts idle and empty", () => {
    const { result } = renderHook(() => usePager<number>());
    expect(result.current).toMatchObject({ items: [], status: "idle", error: null, hasMore: false, total: null });
  });

  it("loads the first page", async () => {
    const { result } = renderHook(() => usePager<number>());
    act(() => result.current.start(async () => ({ items: [1, 2], nextCursor: "2", total: 5 })));

    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current).toMatchObject({ items: [1, 2], hasMore: true, total: 5 });
  });

  it("appends the next page with the cursor it was given", async () => {
    const fetcher = vi.fn(async (cursor: string | null): Promise<Page<number>> =>
      cursor === null ? { items: [1, 2], nextCursor: "2" } : { items: [3], nextCursor: null },
    );
    const { result } = renderHook(() => usePager<number>());

    act(() => result.current.start(fetcher));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.items).toEqual([1, 2, 3]));

    expect(fetcher).toHaveBeenLastCalledWith("2", expect.any(AbortSignal));
    expect(result.current.hasMore).toBe(false);
  });

  it("ignores loadMore while a page is loading", async () => {
    const page = deferred<Page<number>>();
    const fetcher = vi.fn(() => page.promise);
    const { result } = renderHook(() => usePager<number>());

    act(() => result.current.start(fetcher));
    act(() => result.current.loadMore());
    act(() => result.current.loadMore());
    expect(fetcher).toHaveBeenCalledTimes(1);

    await act(async () => page.resolve({ items: [1], nextCursor: null }));
  });

  it("does nothing on loadMore when there are no more pages", async () => {
    const fetcher = vi.fn(async () => ({ items: [1], nextCursor: null }));
    const { result } = renderHook(() => usePager<number>());

    act(() => result.current.start(fetcher));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    act(() => result.current.loadMore());
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("reports a LookupError's code, or `unknown` for anything else", async () => {
    const { result } = renderHook(() => usePager<number>());

    act(() => result.current.start(() => Promise.reject(new LookupError("rate_limited"))));
    await waitFor(() => expect(result.current.error).toBe("rate_limited"));
    expect(result.current.status).toBe("error");

    act(() => result.current.start(() => Promise.reject(new Error("boom"))));
    await waitFor(() => expect(result.current.error).toBe("unknown"));
  });

  it("keeps loaded items when a later page fails, and can retry it", async () => {
    let failNext = true;
    const fetcher = vi.fn(async (cursor: string | null): Promise<Page<number>> => {
      if (cursor === null) return { items: [1], nextCursor: "1" };
      if (failNext) {
        failNext = false;
        throw new Error("network");
      }
      return { items: [2], nextCursor: null };
    });
    const { result } = renderHook(() => usePager<number>());

    act(() => result.current.start(fetcher));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.items).toEqual([1]);

    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.items).toEqual([1, 2]));
  });

  it("ignores a slow earlier search that finishes after a newer one", async () => {
    const slow = deferred<Page<string>>();
    const { result } = renderHook(() => usePager<string>());

    act(() => result.current.start(() => slow.promise));
    act(() => result.current.start(async () => ({ items: ["new"], nextCursor: null })));
    await waitFor(() => expect(result.current.items).toEqual(["new"]));

    await act(async () => slow.resolve({ items: ["old"], nextCursor: "x" }));
    expect(result.current.items).toEqual(["new"]);
    expect(result.current.hasMore).toBe(false);
  });

  it("aborts the request in flight when a new list starts", () => {
    let signal: AbortSignal | undefined;
    const { result } = renderHook(() => usePager<number>());

    act(() =>
      result.current.start((_c, s) => {
        signal = s;
        return new Promise(() => {});
      }),
    );
    act(() => result.current.start(() => new Promise(() => {})));
    expect(signal?.aborted).toBe(true);
  });

  it("reset clears everything and drops a late response", async () => {
    const page = deferred<Page<number>>();
    const { result } = renderHook(() => usePager<number>());

    act(() => result.current.start(() => page.promise));
    act(() => result.current.reset());
    await act(async () => page.resolve({ items: [1], nextCursor: null }));

    expect(result.current).toMatchObject({ items: [], status: "idle", hasMore: false });
  });

  it("aborts the request in flight on unmount", () => {
    let signal: AbortSignal | undefined;
    const { result, unmount } = renderHook(() => usePager<number>());
    act(() =>
      result.current.start((_c, s) => {
        signal = s;
        return new Promise(() => {});
      }),
    );
    unmount();
    expect(signal?.aborted).toBe(true);
  });

  it("with a key, drops items already in the list or repeated in a page", async () => {
    const fetcher = async (cursor: string | null): Promise<Page<number>> =>
      cursor === null ? { items: [1, 2, 2], nextCursor: "2" } : { items: [2, 3, 3], nextCursor: null };
    const { result } = renderHook(() => usePager<number>(String));

    act(() => result.current.start(fetcher));
    await waitFor(() => expect(result.current.items).toEqual([1, 2]));
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.items).toEqual([1, 2, 3]));
  });
});
