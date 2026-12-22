import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { RetweetersClient } from "@/lib/client";
import { mockMediaItem, mockProfile } from "@/lib/mock/data";
import { LookupError, type MediaPage } from "@/lib/types";
import { deferred } from "@/test/deferred";
import { scrollIntoView } from "@/test/intersection-observer";
import { ProfileMediaDialog } from "./ProfileMediaDialog";

const profile = { ...mockProfile("test", 1), name: "Ada Lovelace", handle: "ada" };
const items = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => mockMediaItem("ada", from + i));

function clientWith(getProfileMedia: RetweetersClient["getProfileMedia"]): RetweetersClient {
  return { findRetweeters: vi.fn(), getProfileMedia: vi.fn(getProfileMedia) };
}

function renderDialog(client: RetweetersClient, p = profile) {
  const props = { profile: p, client, onClose: vi.fn(), onOpenMedia: vi.fn() };
  const utils = render(<ProfileMediaDialog {...props} />);
  return { ...utils, props };
}

const mediaList = () => screen.getAllByRole("list")[0];

describe("ProfileMediaDialog", () => {
  it("is closed with no profile", () => {
    renderDialog(clientWith(vi.fn()), null as never);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows the profile, and the card's media while the full list loads", () => {
    const page = deferred<MediaPage>();
    renderDialog(clientWith(() => page.promise));

    expect(screen.getByRole("dialog", { name: "@ada media" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Ada Lovelace" })).toBeInTheDocument();
    expect(within(mediaList()).getAllByRole("listitem")).toHaveLength(profile.recentMedia.length);
    expect(screen.getByRole("status")).toHaveTextContent(/loading more posts/i);
  });

  it("asks for this profile's media and shows the total", async () => {
    const client = clientWith(async () => ({ items: items(0, 12), total: 30, nextCursor: "12" }));
    renderDialog(client);

    expect(await screen.findByText("30 posts with images or video, newest first")).toBeInTheDocument();
    expect(client.getProfileMedia).toHaveBeenCalledWith("ada", null, expect.any(AbortSignal));
    expect(within(mediaList()).getAllByRole("listitem")).toHaveLength(12);
  });

  it("loads the next page when the end scrolls into view, and stops at the last", async () => {
    const client = clientWith(async (_h, cursor) =>
      cursor === null ? { items: items(0, 12), total: 15, nextCursor: "12" } : { items: items(12, 15), total: 15, nextCursor: null },
    );
    renderDialog(client);
    await screen.findByText(/15 posts/);

    scrollIntoView(screen.getByRole("status"));
    await waitFor(() => expect(within(mediaList()).getAllByRole("listitem")).toHaveLength(15));
    expect(client.getProfileMedia).toHaveBeenLastCalledWith("ada", "12", expect.any(AbortSignal));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("offers to try again when loading fails", async () => {
    let fail = true;
    const client = clientWith(async () => {
      if (fail) throw new LookupError("rate_limited");
      return { items: items(0, 3), total: 3, nextCursor: null };
    });
    renderDialog(client);

    const retry = await screen.findByRole("button", { name: /try again/i });
    fail = false;
    await userEvent.click(retry);
    expect(await screen.findByText(/3 posts/)).toBeInTheDocument();
  });

  it("opens a media item", async () => {
    const { props } = renderDialog(clientWith(() => new Promise(() => {})));
    await userEvent.click(within(mediaList()).getAllByRole("button")[0]);
    expect(props.onOpenMedia).toHaveBeenCalledWith(profile.recentMedia[0]);
  });

  it("closes from the close button", async () => {
    const { props } = renderDialog(clientWith(() => new Promise(() => {})));
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(props.onClose).toHaveBeenCalled();
  });

  it("starts over when it switches to another profile", async () => {
    const client = clientWith(async (handle) => ({ items: [], total: handle === "ada" ? 5 : 9, nextCursor: null }));
    const { rerender, props } = renderDialog(client);
    await screen.findByText(/5 posts/);

    rerender(<ProfileMediaDialog {...props} profile={{ ...profile, id: "other", handle: "grace", name: "Grace Hopper" }} />);
    expect(await screen.findByText(/9 posts/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Grace Hopper" })).toBeInTheDocument();
  });
});
