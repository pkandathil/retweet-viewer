import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatGrid } from "./StatGrid";

const profile = { followers: 12_400, following: 812, tweets: 104_000 };

describe("StatGrid", () => {
  it("pairs each label with its formatted count", () => {
    render(<StatGrid profile={profile} />);
    const terms = screen.getAllByRole("term").map((t) => t.textContent);
    const values = screen.getAllByRole("definition").map((d) => d.textContent);
    expect(terms).toEqual(["Followers", "Following", "Tweets"]);
    expect(values).toEqual(["12.4K", "812", "104K"]);
  });

  it("uses the tone's background", () => {
    const { container, rerender } = render(<StatGrid profile={profile} />);
    expect(container.firstChild).toHaveClass("bg-surface-muted");
    rerender(<StatGrid profile={profile} tone="surface" />);
    expect(container.firstChild).toHaveClass("bg-surface");
    expect(container.firstChild).not.toHaveClass("bg-surface-muted");
  });

  it("lets className override its padding", () => {
    const { container } = render(<StatGrid profile={profile} className="sm:px-5" />);
    expect(container.firstChild).toHaveClass("sm:px-5");
    expect(container.firstChild).not.toHaveClass("sm:px-2");
  });
});
