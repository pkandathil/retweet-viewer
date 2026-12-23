import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { mockProfile } from "@/lib/mock/data";
import { ProfileCard } from "./ProfileCard";

const profile = { ...mockProfile("test", 0), name: "Ada Lovelace", handle: "ada", profileUrl: "https://x.com/ada" };

function renderCard(overrides = {}) {
  const props = { profile, onOpenMedia: vi.fn(), onViewMore: vi.fn(), ...overrides };
  render(<ProfileCard {...props} />);
  return props;
}

describe("ProfileCard", () => {
  it("links the name and handle to the profile in a new tab", () => {
    renderCard();
    const link = screen.getByRole("link", { name: /ada lovelace/i });
    expect(link).toHaveAttribute("href", "https://x.com/ada");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
    expect(link).toHaveTextContent("@ada");
  });

  it("shows the initials when there's no picture", () => {
    renderCard();
    expect(screen.getByText("AL")).toBeInTheDocument();
  });

  it("shows at most nine media tiles", () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ ...profile.recentMedia[0], id: `m${i}` }));
    renderCard({ profile: { ...profile, recentMedia: many } });
    const list = screen.getByRole("list", { name: "Latest media from @ada" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(9);
  });

  it("says so when there is no media", () => {
    renderCard({ profile: { ...profile, recentMedia: [] } });
    expect(screen.getByText(/no images or videos yet/i)).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("opens a media item", async () => {
    const { onOpenMedia } = renderCard();
    const list = screen.getByRole("list", { name: "Latest media from @ada" });
    await userEvent.click(within(list).getAllByRole("button")[0]);
    expect(onOpenMedia).toHaveBeenCalledWith(profile.recentMedia[0]);
  });

  it("asks to view more for this profile", async () => {
    const { onViewMore } = renderCard();
    await userEvent.click(screen.getByRole("button", { name: "View more from @ada" }));
    expect(onViewMore).toHaveBeenCalledWith(profile);
  });

  it("can't view more when there is no media", async () => {
    const { onViewMore } = renderCard({ profile: { ...profile, recentMedia: [] } });
    const button = screen.getByRole("button", { name: "View more from @ada" });
    expect(button).toBeDisabled();
    await userEvent.click(button);
    expect(onViewMore).not.toHaveBeenCalled();
  });
});
