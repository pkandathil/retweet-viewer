import { describe, expect, it } from "vitest";
import { cn } from "./cn";

describe("cn", () => {
  it("joins classes and drops falsy values", () => {
    expect(cn("a", false, undefined, null, "b")).toBe("a b");
  });

  it("lets a later class override a conflicting earlier one", () => {
    expect(cn("px-2 py-3", "px-5")).toBe("py-3 px-5");
    expect(cn("sm:px-2", "sm:px-5")).toBe("sm:px-5");
  });

  it("knows the custom colour tokens", () => {
    expect(cn("bg-canvas", "bg-surface")).toBe("bg-surface");
    expect(cn("text-sm text-ink-muted", "text-ink")).toBe("text-sm text-ink");
  });

  it("knows the custom tracking-label token", () => {
    expect(cn("tracking-label", "tracking-wide")).toBe("tracking-wide");
  });
});
