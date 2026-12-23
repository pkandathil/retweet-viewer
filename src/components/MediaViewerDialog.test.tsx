import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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

  it("loads the full-size image as-is, not through the image optimizer", async () => {
    const fullUrl = "https://pbs.twimg.com/media/abc?format=jpg&name=large";
    renderViewer({ ...image, thumbnailUrl: "https://pbs.twimg.com/media/abc?format=jpg&name=360x360", fullUrl });
    const img = screen.getByRole("dialog").querySelector("img")!;
    expect(img).toHaveAttribute("src", fullUrl);
    expect(screen.getByRole("status")).toHaveTextContent(/loading image/i);
    fireEvent.load(img);
    await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
  });

  it("shows the player for a video and starts playing it", async () => {
    renderViewer({ ...image, kind: "video", videoUrl: "https://video.twimg.com/v.mp4", durationSeconds: 14 });
    expect(screen.getByRole("dialog", { name: "Video" })).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "Seek" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Pause video" })).toBeInTheDocument();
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
