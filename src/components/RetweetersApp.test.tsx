import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createMockClient, type RetweetersClient } from "@/lib/client";
import { ERROR_COPY } from "@/lib/errors";
import { mockProfiles } from "@/lib/mock/data";
import { LookupError, type RetweetersPage } from "@/lib/types";
import { deferred } from "@/test/deferred";
import { scrollIntoView } from "@/test/intersection-observer";
import { RetweetersApp } from "./RetweetersApp";

const POST = "https://x.com/someone/status/1870000000000000000";
const profiles = mockProfiles(12, "app-test");

/** Pages of 6 from `profiles`, with no delay. */
function pagedClient(): RetweetersClient {
  return {
    findRetweeters: vi.fn(async (_url: string, cursor: string | null) => {
      const start = cursor ? Number(cursor) : 0;
      const end = start + 6;
      return { profiles: profiles.slice(start, end), nextCursor: end < profiles.length ? String(end) : null };
    }),
    getProfileMedia: vi.fn(() => new Promise<never>(() => {})),
  };
}

async function search(url: string) {
  const input = screen.getByLabelText("Post URL");
  await userEvent.clear(input);
  await userEvent.type(input, url);
  await userEvent.click(screen.getByRole("button", { name: /find retweeters|looking/i }));
}

const cards = () => screen.queryAllByRole("button", { name: /^view more from/i });

describe("RetweetersApp", () => {
  it("starts with an empty box and a hint", () => {
    render(<RetweetersApp client={pagedClient()} />);
    expect(screen.getByRole("heading", { level: 1, name: /who retweeted this/i })).toBeInTheDocument();
    expect(screen.getByLabelText("Post URL")).toHaveValue("");
    expect(screen.getByText(/press find retweeters/i)).toBeInTheDocument();
  });

  it("rejects a link that isn't a post without calling the server", async () => {
    const client = pagedClient();
    render(<RetweetersApp client={client} />);
    await search("hello");

    expect(screen.getByRole("alert")).toHaveTextContent(ERROR_COPY.invalid_url.title);
    expect(screen.queryByText(/press find retweeters/i)).not.toBeInTheDocument();
    expect(client.findRetweeters).not.toHaveBeenCalled();
  });

  it("shows progress, then a card per profile", async () => {
    const page = deferred<RetweetersPage>();
    const client = { ...pagedClient(), findRetweeters: vi.fn(() => page.promise) };
    render(<RetweetersApp client={client} />);
    await search(POST);

    expect(screen.getByRole("status")).toHaveTextContent(/finding retweeters/i);
    expect(screen.getAllByTestId("profile-card-skeleton").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /looking/i })).toHaveAttribute("aria-disabled", "true");

    page.resolve({ profiles: profiles.slice(0, 3), nextCursor: null });
    await waitFor(() => expect(cards()).toHaveLength(3));
    expect(screen.queryByTestId("profile-card-skeleton")).not.toBeInTheDocument();
    expect(screen.getByText(/that.s everyone · 3 profiles/i)).toBeInTheDocument();
    expect(client.findRetweeters).toHaveBeenCalledWith(POST, null, expect.any(AbortSignal));
  });

  it.each(["no_retweets", "not_enough_retweets", "rate_limited", "unknown"] as const)(
    "explains a %s error from the server",
    async (code) => {
      const client = { ...pagedClient(), findRetweeters: vi.fn().mockRejectedValue(new LookupError(code)) };
      render(<RetweetersApp client={client} />);
      await search(POST);
      expect(await screen.findByRole("alert")).toHaveTextContent(ERROR_COPY[code].title);
    },
  );

  it("clears the error once a search succeeds", async () => {
    render(<RetweetersApp client={pagedClient()} />);
    await search("hello");
    expect(screen.getByRole("alert")).toBeInTheDocument();

    await search(POST);
    await waitFor(() => expect(cards().length).toBeGreaterThan(0));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("loads more profiles as the list end scrolls into view", async () => {
    const client = pagedClient();
    render(<RetweetersApp client={client} />);
    await search(POST);
    await waitFor(() => expect(cards()).toHaveLength(6));

    scrollIntoView(screen.getByRole("status"));
    await waitFor(() => expect(cards()).toHaveLength(12));
    expect(client.findRetweeters).toHaveBeenLastCalledWith(POST, "6", expect.any(AbortSignal));
    expect(screen.getByText(/that.s everyone · 12 profiles/i)).toBeInTheDocument();
  });

  it("keeps the profiles and offers a retry when a later page fails", async () => {
    const client = pagedClient();
    const ok = client.findRetweeters;
    client.findRetweeters = vi.fn(async (url, cursor, signal) => {
      if (cursor === "6" && vi.mocked(client.findRetweeters).mock.calls.length === 2) throw new Error("network");
      return ok(url, cursor, signal);
    });
    render(<RetweetersApp client={client} />);
    await search(POST);
    await waitFor(() => expect(cards()).toHaveLength(6));

    scrollIntoView(screen.getByRole("status"));
    await userEvent.click(await screen.findByRole("button", { name: /try again/i }));
    await waitFor(() => expect(cards()).toHaveLength(12));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("searches straight away with initialUrl", async () => {
    const client = pagedClient();
    render(<RetweetersApp client={client} initialUrl={POST} />);
    expect(screen.getByLabelText("Post URL")).toHaveValue(POST);
    await waitFor(() => expect(cards()).toHaveLength(6));
    expect(client.findRetweeters).toHaveBeenCalledTimes(1);
  });

  it("opens a profile's media, then a media item, then searches that post", async () => {
    const client = { ...createMockClient(0), findRetweeters: pagedClient().findRetweeters };
    vi.spyOn(client, "findRetweeters");
    render(<RetweetersApp client={client} />);
    await search(POST);
    await waitFor(() => expect(cards().length).toBeGreaterThan(0));

    const first = profiles[0];
    await userEvent.click(screen.getByRole("button", { name: `View more from @${first.handle}` }));
    const sheet = screen.getByRole("dialog", { name: `@${first.handle} media` });

    await userEvent.click(within(sheet).getAllByRole("button", { name: /open image|play video/i })[0]);
    const viewer = screen.getByRole("dialog", { name: /image|video/i });
    await userEvent.click(within(viewer).getByRole("button", { name: /find retweeters of this post/i }));

    const postUrl = first.recentMedia[0].postUrl;
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Post URL")).toHaveValue(postUrl);
    expect(client.findRetweeters).toHaveBeenLastCalledWith(postUrl, null, expect.any(AbortSignal));
    expect(window.scrollTo).toHaveBeenCalled();
  });

  it("closes the media viewer without closing the profile sheet underneath", async () => {
    render(<RetweetersApp client={pagedClient()} />);
    await search(POST);
    await waitFor(() => expect(cards().length).toBeGreaterThan(0));

    await userEvent.click(cards()[0]);
    const sheet = screen.getByRole("dialog", { name: /media$/ });
    await userEvent.click(within(sheet).getAllByRole("button", { name: /open image|play video/i })[0]);
    const viewer = screen.getByRole("dialog", { name: /^(image|video)$/i });
    await userEvent.click(within(viewer).getByRole("button", { name: "Close" }));

    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(screen.getByRole("dialog", { name: /media$/ })).toBeInTheDocument();
  });
});
