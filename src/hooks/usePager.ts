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

/**
 * Cursor pagination. `start` begins a new list (cancelling any request in
 * flight); `loadMore` appends the next page and ignores calls while loading.
 */
export function usePager<T>() {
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
      setState((s) => ({
        items: append ? [...s.items, ...page.items] : page.items,
        nextCursor: page.nextCursor,
        total: page.total ?? s.total,
        status: "ready",
        error: null,
      }));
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
