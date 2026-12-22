"use client";

import { useCallback, useEffect, useRef } from "react";

/**
 * Returns a ref for a sentinel element; `onVisible` runs when it comes within
 * `rootMargin` of the viewport. `resetKey` (such as the item count) re-arms the
 * observer after each page, so a sentinel that stays in view keeps loading.
 */
export function useLoadMoreOnVisible(
  onVisible: () => void,
  enabled: boolean,
  resetKey: unknown,
  rootMargin = "400px 0px",
) {
  const callback = useRef(onVisible);
  useEffect(() => {
    callback.current = onVisible;
  });

  return useCallback(
    (node: HTMLElement | null) => {
      if (!node || !enabled || typeof IntersectionObserver === "undefined") return;
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) callback.current();
        },
        { rootMargin },
      );
      observer.observe(node);
      return () => observer.disconnect();
    },
    // resetKey is intentionally a dependency: a new callback re-creates the observer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enabled, rootMargin, resetKey],
  );
}
