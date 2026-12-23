"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LookupError, type LookupErrorCode } from "@/lib/types";

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
  total?: number;
}

export type PageFetcher<T> = (cursor: string | null, signal: AbortSignal) => Promise<Page<T>>;

export interface PagerState<T> {
  items: T[];
  nextCursor: string | null;
  total: number | null;
  /** idle: nothing requested yet (or reset). */
  status: "idle" | "loading" | "ready" | "error";
  error: LookupErrorCode | null;
}

const INITIAL: PagerState<never> = { items: [], nextCursor: null, total: null, status: "idle", error: null };

/** `items` without any whose key is in `seen` or repeats an earlier one. */
function withoutRepeats<T>(items: T[], getKey: (item: T) => string, seen: T[]): T[] {
  const keys = new Set(seen.map(getKey));
  return items.filter((item) => {
    const key = getKey(item);
    if (keys.has(key)) return false;
    keys.add(key);
    return true;
  });
}

/**
 * Cursor pagination. `start` begins a new list (cancelling any request in
 * flight); `loadMore` appends the next page and ignores calls while loading.
 * With `getKey`, an item whose key is already in the list is dropped, since
 * upstream pages can overlap.
 */
export function usePager<T>(getKey?: (item: T) => string) {
  const getKeyRef = useRef(getKey);
  getKeyRef.current = getKey;
  const [state, setState] = useState<PagerState<T>>(INITIAL);
  const fetcherRef = useRef<PageFetcher<T> | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const cursorRef = useRef<string | null>(null);
  const loadingRef = useRef(false);

  const run = useCallback(async (fetcher: PageFetcher<T>, cursor: string | null) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    loadingRef.current = true;
    const append = cursor !== null;

    setState((s) => (append ? { ...s, status: "loading", error: null } : { ...INITIAL, status: "loading" }));

    try {
      const page = await fetcher(cursor, controller.signal);
      if (controller.signal.aborted) return;
      cursorRef.current = page.nextCursor;
      setState((s) => {
        const key = getKeyRef.current;
        const fresh = key ? withoutRepeats(page.items, key, append ? s.items : []) : page.items;
        return {
          items: append ? [...s.items, ...fresh] : fresh,
          nextCursor: page.nextCursor,
          total: page.total ?? s.total,
          status: "ready",
          error: null,
        };
      });
    } catch (err) {
      if (controller.signal.aborted) return;
      setState((s) => ({ ...s, status: "error", error: err instanceof LookupError ? err.code : "unknown" }));
    } finally {
      if (controllerRef.current === controller) loadingRef.current = false;
    }
  }, []);

  const start = useCallback(
    (fetcher: PageFetcher<T>) => {
      fetcherRef.current = fetcher;
      cursorRef.current = null;
      void run(fetcher, null);
    },
    [run],
  );

  const loadMore = useCallback(() => {
    const fetcher = fetcherRef.current;
    if (!fetcher || loadingRef.current || cursorRef.current === null) return;
    void run(fetcher, cursorRef.current);
  }, [run]);

  const reset = useCallback(() => {
    controllerRef.current?.abort();
    fetcherRef.current = null;
    cursorRef.current = null;
    loadingRef.current = false;
    setState(INITIAL);
  }, []);

  useEffect(() => () => controllerRef.current?.abort(), []);

  return { ...state, hasMore: state.nextCursor !== null, start, loadMore, reset };
}
