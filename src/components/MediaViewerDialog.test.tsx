import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { MediaItem } from "@/lib/types";
import { MediaViewerDialog } from "./MediaViewerDialog";

const image: MediaItem = {
  id: "i",
  kind: "image",
  postUrl: "https://x.com/a/status/42",
  placeholderColor: "#EBD9AF",
  width: 1200,
  height: 900,
};

function renderViewer(item: MediaItem | null) {
  const props = { item, onClose: vi.fn(), onFindRetweeters: vi.fn() };
  render(<MediaViewerDialog {...props} />);
  return props;
}

describe("MediaViewerDialog", () => {
  it("is closed with no item", () => {
    renderViewer(null);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows an image at its own aspect ratio", () => {
    renderViewer(image);
    expect(screen.getByRole("dialog", { name: "Image" })).toBeInTheDocument();
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
    const frame = screen.getByRole("button", { name: /find retweeters/i }).previousElementSibling;
    expect(frame).toHaveStyle({ aspectRatio: "1200 / 900" });
  });

  it("shows the player for a video", () => {
    renderViewer({ ...image, kind: "video", durationSeconds: 14 });
    expect(screen.getByRole("dialog", { name: "Video" })).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "Seek" })).toBeInTheDocument();
  });

  it("closes from the close button", async () => {
    const { onClose } = renderViewer(image);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("finds retweeters of this media's post", async () => {
    const { onFindRetweeters } = renderViewer(image);
    await userEvent.click(screen.getByRole("button", { name: /find retweeters of this post/i }));
    expect(onFindRetweeters).toHaveBeenCalledWith("https://x.com/a/status/42");
  });
});
