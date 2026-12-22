import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { MediaItem } from "@/lib/types";
import { VideoPlayer } from "./VideoPlayer";

const item: MediaItem = {
  id: "v",
  kind: "video",
  postUrl: "https://x.com/a/status/1",
  placeholderColor: "#000",
  videoUrl: "https://video.twimg.com/v.mp4",
  width: 1280,
  height: 720,
  durationSeconds: 14,
};

function video(container: HTMLElement) {
  return container.querySelector("video")!;
}

describe("VideoPlayer", () => {
  it("starts paused, showing the known length", () => {
    render(<VideoPlayer item={item} />);
    expect(screen.getAllByRole("button", { name: "Play video" })).toHaveLength(2);
    expect(screen.getByText("0:00 / 0:14")).toBeInTheDocument();
  });

  it("plays and pauses from the control bar", async () => {
    render(<VideoPlayer item={item} />);
    await userEvent.click(screen.getAllByRole("button", { name: "Play video" })[0]);

    // The big centre button goes away while playing.
    expect(screen.getAllByRole("button", { name: /video/ })).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Pause video" }));
    expect(screen.getAllByRole("button", { name: "Play video" })).toHaveLength(2);
  });

  it("follows the video's time and real duration", () => {
    const { container } = render(<VideoPlayer item={item} />);
    const v = video(container);

    Object.defineProperty(v, "duration", { value: 75, configurable: true });
    fireEvent.loadedMetadata(v);
    v.currentTime = 4;
    fireEvent.timeUpdate(v);

    expect(screen.getByText("0:04 / 1:15")).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "Seek" })).toHaveValue("4");
  });

  it("seeks the video with the slider", () => {
    const { container } = render(<VideoPlayer item={item} />);
    fireEvent.change(screen.getByRole("slider", { name: "Seek" }), { target: { value: "7" } });
    expect(video(container).currentTime).toBe(7);
    expect(screen.getByText("0:07 / 0:14")).toBeInTheDocument();
  });
});
