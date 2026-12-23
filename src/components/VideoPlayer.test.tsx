import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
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

  it("plays straight away with autoPlay", async () => {
    const { container } = render(<VideoPlayer item={item} autoPlay />);
    expect(await screen.findByRole("button", { name: "Pause video" })).toBeInTheDocument();
    expect(video(container).paused).toBe(false);
    expect(video(container).muted).toBe(false);
  });

  it("plays muted when the browser won't autoplay with sound, and can unmute", async () => {
    const play = HTMLMediaElement.prototype.play;
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (this: HTMLMediaElement) {
      return this.muted ? play.call(this) : Promise.reject(new DOMException("no sound", "NotAllowedError"));
    });
    const { container } = render(<VideoPlayer item={item} autoPlay />);

    expect(await screen.findByRole("button", { name: "Pause video" })).toBeInTheDocument();
    expect(video(container).muted).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Unmute" }));
    expect(video(container).muted).toBe(false);
    expect(screen.getByRole("button", { name: "Mute" })).toBeInTheDocument();
  });

  it("shows the play button if it can't autoplay at all", async () => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockRejectedValue(new DOMException("no", "NotAllowedError"));
    render(<VideoPlayer item={item} autoPlay />);
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Play video" })).toHaveLength(2));
  });

  it("stops playing and drops its source when it goes away, so the download stops", () => {
    const load = vi.spyOn(HTMLMediaElement.prototype, "load");
    const { container, unmount } = render(<VideoPlayer item={item} autoPlay />);
    const v = video(container);
    expect(v.paused).toBe(false);
    unmount();
    expect(v.paused).toBe(true);
    expect(v).not.toHaveAttribute("src");
    expect(load).toHaveBeenCalled();
  });

  it("says so when the video can't load, with a link to the post", () => {
    const { container } = render(<VideoPlayer item={item} />);
    fireEvent.error(video(container));
    expect(screen.getByRole("alert")).toHaveTextContent(/couldn.t load this video/i);
    expect(screen.getByRole("link", { name: "Watch it on X" })).toHaveAttribute("href", item.postUrl);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});
