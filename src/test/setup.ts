import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { MockIntersectionObserver, resetIntersectionObservers } from "./intersection-observer";

afterEach(() => {
  cleanup();
  resetIntersectionObservers();
});

// --- Stand-ins for browser APIs jsdom doesn't implement ---------------------

globalThis.IntersectionObserver = MockIntersectionObserver;

window.scrollTo = vi.fn() as typeof window.scrollTo;

window.matchMedia = (query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }) as MediaQueryList;

// <dialog>: open/close and the "close" event, which the Dialog component relies on.
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
}

// <video>: play/pause that update `paused` and fire the matching events.
const paused = new WeakMap<HTMLMediaElement, boolean>();
Object.defineProperty(HTMLMediaElement.prototype, "paused", {
  configurable: true,
  get() {
    return paused.get(this) ?? true;
  },
});
HTMLMediaElement.prototype.play = function () {
  paused.set(this, false);
  this.dispatchEvent(new Event("play"));
  return Promise.resolve();
};
HTMLMediaElement.prototype.pause = function () {
  paused.set(this, true);
  this.dispatchEvent(new Event("pause"));
};
// jsdom doesn't implement load(); a no-op stands in for it.
HTMLMediaElement.prototype.load = function () {};
