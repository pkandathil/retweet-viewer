import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it } from "vitest";
import { LoadingStatus } from "./LoadingStatus";

describe("LoadingStatus", () => {
  it("announces its label politely", () => {
    render(<LoadingStatus label="Loading more posts…" />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Loading more posts…");
    expect(status).toHaveAttribute("aria-live", "polite");
  });

  it("passes its ref to the element", () => {
    const ref = createRef<HTMLDivElement>();
    render(<LoadingStatus label="x" ref={ref} />);
    expect(ref.current).toBe(screen.getByRole("status"));
  });

  it("lets className override its own classes", () => {
    render(<LoadingStatus label="x" className="min-h-20 py-6" />);
    const status = screen.getByRole("status");
    expect(status).toHaveClass("min-h-20", "py-6");
    expect(status).not.toHaveClass("min-h-13");
  });
});
