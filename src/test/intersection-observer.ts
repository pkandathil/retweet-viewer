/**
 * jsdom has no IntersectionObserver. This stand-in records what is observed,
 * and `scrollIntoView()` tells observers that an element came into view.
 */
type Entry = { callback: IntersectionObserverCallback; observer: MockIntersectionObserver };

const observed = new Map<Element, Set<Entry>>();

export class MockIntersectionObserver implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin: string;
  readonly thresholds = [0];
  readonly scrollMargin = "0px";
  private entries = new Set<Element>();

  constructor(
    private callback: IntersectionObserverCallback,
    options?: IntersectionObserverInit,
  ) {
    this.rootMargin = options?.rootMargin ?? "0px";
  }

  observe(el: Element) {
    this.entries.add(el);
    if (!observed.has(el)) observed.set(el, new Set());
    observed.get(el)!.add({ callback: this.callback, observer: this });
  }

  unobserve(el: Element) {
    this.entries.delete(el);
    for (const e of observed.get(el) ?? []) if (e.observer === this) observed.get(el)!.delete(e);
  }

  disconnect() {
    for (const el of [...this.entries]) this.unobserve(el);
  }

  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

/** Fire every observer watching `el`, as if it had scrolled into view. */
export function scrollIntoView(el: Element) {
  for (const { callback, observer } of [...(observed.get(el) ?? [])]) {
    callback([{ target: el, isIntersecting: true } as IntersectionObserverEntry], observer);
  }
}

export function isObserved(el: Element): boolean {
  return (observed.get(el)?.size ?? 0) > 0;
}

export function resetIntersectionObservers() {
  observed.clear();
}
