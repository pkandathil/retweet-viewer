import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { isObserved, scrollIntoView } from "@/test/intersection-observer";
import { useLoadMoreOnVisible } from "./useLoadMoreOnVisible";

function Sentinel({ onVisible, enabled, resetKey = 0 }: { onVisible: () => void; enabled: boolean; resetKey?: number }) {
  const ref = useLoadMoreOnVisible(onVisible, enabled, resetKey);
  return <div ref={ref} data-testid="sentinel" />;
}

describe("useLoadMoreOnVisible", () => {
  it("calls back when the element comes into view", () => {
    const onVisible = vi.fn();
    render(<Sentinel onVisible={onVisible} enabled />);
    scrollIntoView(screen.getByTestId("sentinel"));
    expect(onVisible).toHaveBeenCalledTimes(1);
  });

  it("doesn't watch while disabled", () => {
    const onVisible = vi.fn();
    render(<Sentinel onVisible={onVisible} enabled={false} />);
    const el = screen.getByTestId("sentinel");
    expect(isObserved(el)).toBe(false);
    scrollIntoView(el);
    expect(onVisible).not.toHaveBeenCalled();
  });

  it("starts watching once enabled, and stops on unmount", () => {
    const onVisible = vi.fn();
    const { rerender, unmount } = render(<Sentinel onVisible={onVisible} enabled={false} />);
    const el = screen.getByTestId("sentinel");

    rerender(<Sentinel onVisible={onVisible} enabled />);
    expect(isObserved(el)).toBe(true);

    unmount();
    expect(isObserved(el)).toBe(false);
  });

  it("uses the latest callback without re-observing", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(<Sentinel onVisible={first} enabled />);
    rerender(<Sentinel onVisible={second} enabled />);

    scrollIntoView(screen.getByTestId("sentinel"));
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});
