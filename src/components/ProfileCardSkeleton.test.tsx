import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProfileCardSkeleton } from "./ProfileCardSkeleton";

describe("ProfileCardSkeleton", () => {
  it("is hidden from screen readers", () => {
    render(<ProfileCardSkeleton />);
    expect(screen.getByTestId("profile-card-skeleton")).toHaveAttribute("aria-hidden", "true");
  });

  it("stops pulsing for people who prefer reduced motion", () => {
    const { container } = render(<ProfileCardSkeleton delayMs={300} />);
    const bones = container.querySelectorAll(".animate-pulse");
    expect(bones.length).toBeGreaterThan(0);
    for (const bone of bones) {
      expect(bone).toHaveClass("motion-reduce:animate-none");
      expect(bone).toHaveStyle({ animationDelay: "300ms" });
    }
  });
});
