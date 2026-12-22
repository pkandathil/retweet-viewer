import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { MediaItem } from "@/lib/types";
import { MediaTile, mediaLabel } from "./MediaTile";

const image: MediaItem = {
  id: "i1",
  kind: "image",
  postUrl: "https://x.com/a/status/1",
  placeholderColor: "#9FBBBE",
  width: 1200,
  height: 900,
};
const video: MediaItem = { ...image, id: "v1", kind: "video", durationSeconds: 62 };

describe("mediaLabel", () => {
  it("names images by position", () => {
    expect(mediaLabel(image, 3)).toBe("Open image 3");
  });

  it("names videos with their length, when known", () => {
    expect(mediaLabel(video, 1)).toBe("Play video, 1:02");
    expect(mediaLabel({ ...video, durationSeconds: undefined }, 1)).toBe("Play video");
  });
});

describe("MediaTile", () => {
  it("opens the item when clicked", async () => {
    const onOpen = vi.fn();
    render(<MediaTile item={image} position={2} onOpen={onOpen} />);
    await userEvent.click(screen.getByRole("button", { name: "Open image 2" }));
    expect(onOpen).toHaveBeenCalledWith(image);
  });

  it("shows the placeholder colour", () => {
    render(<MediaTile item={image} position={1} onOpen={() => {}} />);
    expect(screen.getByRole("button")).toHaveStyle({ backgroundColor: "#9FBBBE" });
  });

  it("shows a duration badge on videos only", () => {
    const { rerender } = render(<MediaTile item={video} position={1} onOpen={() => {}} />);
    expect(screen.getByText("1:02")).toBeInTheDocument();
    rerender(<MediaTile item={image} position={1} onOpen={() => {}} />);
    expect(screen.queryByText("1:02")).not.toBeInTheDocument();
  });
});
