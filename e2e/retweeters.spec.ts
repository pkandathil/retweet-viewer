import { expect, test, type Page } from "@playwright/test";
import { formatDuration } from "../src/lib/format";
import { MOCK_ERROR_IDS } from "../src/lib/source";
import type { MediaItem, Profile } from "../src/lib/types";
import {
  POST_ID,
  POST_URL,
  allRetweeters,
  card,
  expectError,
  mediaTotal,
  profileCards,
  profileWith,
  search,
  statusIdOf,
} from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /who retweeted this/i })).toBeVisible();
});

function tileName(item: MediaItem, position: number) {
  return item.kind === "video" ? `Play video, ${formatDuration(item.durationSeconds!)}` : `Open image ${position}`;
}

async function openProfile(page: Page, profile: Profile) {
  await card(page, profile).getByRole("button", { name: `View more from @${profile.handle}` }).click();
  const dialog = page.getByRole("dialog", { name: `@${profile.handle} media` });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { name: profile.name })).toBeVisible();
  return dialog;
}

test.describe("search", () => {
  test("shows a prompt before searching", async ({ page }) => {
    await expect(page.getByText("Press Find retweeters to see who reposted this post.")).toBeVisible();
    await expect(profileCards(page)).toHaveCount(0);
  });

  for (const input of ["not a link", "https://example.com/user/status/123", "https://x.com/someone", "https://x.com/someone/status/abc"]) {
    test(`rejects an invalid post URL: ${input}`, async ({ page }) => {
      await search(page, input);
      await expectError(page, "invalid_url");
      await expect(page.getByLabel("Post URL")).toHaveAttribute("aria-invalid", "true");
      await expect(profileCards(page)).toHaveCount(0);
    });
  }

  test("rejects an empty search", async ({ page }) => {
    await page.getByRole("button", { name: /find retweeters/i }).click();
    await expectError(page, "invalid_url");
  });

  test("clears the invalid URL error once a valid link is searched", async ({ page }) => {
    await search(page, "nope");
    await expectError(page, "invalid_url");
    await search(page, POST_URL);
    await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(0);
    await expect(page.getByLabel("Post URL")).not.toHaveAttribute("aria-invalid");
    await expect(page.getByRole("article").first()).toBeVisible();
  });

  test("shows no retweets for a post nobody reposted", async ({ page }) => {
    const id = Object.keys(MOCK_ERROR_IDS).find((k) => MOCK_ERROR_IDS[k as keyof typeof MOCK_ERROR_IDS] === "no_retweets");
    await search(page, `https://x.com/someone/status/${id}`);
    await expectError(page, "no_retweets");
    await expect(profileCards(page)).toHaveCount(0);
  });

  test("shows not enough retweets for a post with fewer than 5", async ({ page }) => {
    await search(page, "https://x.com/someone/status/2");
    await expectError(page, "not_enough_retweets");
  });

  test("shows rate limiting from the data source", async ({ page }) => {
    await search(page, "https://x.com/someone/status/3");
    await expectError(page, "rate_limited");
  });

  for (const form of [
    `twitter.com/someone/status/${POST_ID}`,
    `https://mobile.twitter.com/someone/status/${POST_ID}?s=20`,
    `  x.com/someone/statuses/${POST_ID}/  `,
  ]) {
    test(`accepts another form of post link: ${form.trim()}`, async ({ page }) => {
      const [first] = await allRetweeters(POST_ID);
      await search(page, form);
      await expect(card(page, first)).toBeVisible();
    });
  }
});

test.describe("results", () => {
  test("lists the retweeters of a post with their stats and media", async ({ page }) => {
    const all = await allRetweeters(POST_ID);
    await search(page, POST_URL);

    await expect(profileCards(page)).toHaveCount(9);
    const first = card(page, all[0]);
    await expect(first).toBeVisible();
    await expect(first.getByRole("link", { name: new RegExp(`@${all[0].handle}`) })).toHaveAttribute("href", all[0].profileUrl);
    await expect(first.getByRole("list", { name: `Latest media from @${all[0].handle}` }).getByRole("button")).toHaveCount(
      all[0].recentMedia.length,
    );
  });

  test("loads every retweeter as the page scrolls", async ({ page }) => {
    const all = await allRetweeters(POST_ID);
    await search(page, POST_URL);
    await expect(profileCards(page)).toHaveCount(9);

    const end = page.getByText(`That’s everyone · ${all.length} profiles`);
    await expect(async () => {
      await page.mouse.wheel(0, 5000);
      await expect(end).toBeVisible({ timeout: 1000 });
    }).toPass();
    await expect(profileCards(page)).toHaveCount(all.length);
    await expect(card(page, all[all.length - 1])).toBeVisible();
  });

  test("a new search replaces the old results", async ({ page }) => {
    const other = "1870000000000000042";
    const [firstA] = await allRetweeters(POST_ID);
    const [firstB] = await allRetweeters(other);
    await search(page, POST_URL);
    await expect(card(page, firstA)).toBeVisible();

    await search(page, `https://x.com/someone/status/${other}`);
    await expect(card(page, firstB)).toBeVisible();
    await expect(card(page, firstA)).toHaveCount(0);
  });
});

test.describe("profile media", () => {
  test("opens a retweeter and loads more of their posts", async ({ page }) => {
    const [profile] = await allRetweeters(POST_ID);
    const total = await mediaTotal(profile.handle);
    await search(page, POST_URL);

    const dialog = await openProfile(page, profile);
    await expect(dialog.getByText(`${total} posts with images or video, newest first`)).toBeVisible();
    const tiles = dialog.getByRole("listitem");
    // On a short screen the next page can load straight away, so only wait for the first one.
    expect(total).toBeGreaterThan(9);
    await expect(tiles.nth(8)).toBeVisible();

    await expect(async () => {
      await dialog.getByText("Loading more posts…").scrollIntoViewIfNeeded();
      await expect(tiles).toHaveCount(total, { timeout: 1000 });
    }).toPass();
    await expect(dialog.getByText("Loading more posts…")).toHaveCount(0);
  });

  test("closes with the Close button and with Escape", async ({ page }) => {
    const [profile] = await allRetweeters(POST_ID);
    await search(page, POST_URL);

    let dialog = await openProfile(page, profile);
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toBeHidden();

    dialog = await openProfile(page, profile);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("a retweeter with no media can't be opened", async ({ page }) => {
    // The mock gives every profile media, so serve one without from the API.
    await page.route("**/api/retweeters?*", async (route) => {
      const res = await route.fetch();
      const body = await res.json();
      body.profiles[0].recentMedia = [];
      await route.fulfill({ response: res, json: body });
    });
    const [profile] = await allRetweeters(POST_ID);
    await search(page, POST_URL);

    await expect(card(page, profile).getByText("No images or videos yet.")).toBeVisible();
    await expect(card(page, profile).getByRole("button", { name: `View more from @${profile.handle}` })).toBeDisabled();
  });
});

test.describe("media viewer", () => {
  for (const kind of ["image", "video"] as const) {
    test(`opens a retweeter and views a ${kind} post`, async ({ page }) => {
      const { profile, item, position } = await profileWith(kind);
      await search(page, POST_URL);

      const profileDialog = await openProfile(page, profile);
      await profileDialog.getByRole("button", { name: tileName(item, position), exact: true }).first().click();

      const viewer = page.getByRole("dialog", { name: kind === "video" ? "Video" : "Image" });
      await expect(viewer).toBeVisible();
      if (kind === "video") {
        await expect(viewer.getByRole("slider", { name: "Seek" })).toBeVisible();
        await expect(viewer.getByRole("button", { name: /^(Mute|Unmute)$/ })).toBeVisible();
        await expect(viewer.locator("video")).toHaveCount(1);
      } else {
        await expect(viewer.locator("video")).toHaveCount(0);
      }

      // Closing the viewer goes back to the profile.
      await viewer.getByRole("button", { name: "Close", exact: true }).click();
      await expect(viewer).toBeHidden();
      await expect(profileDialog).toBeVisible();
    });

    test(`opens a retweeter, views a ${kind} post and finds its retweeters`, async ({ page }) => {
      const { profile, item, position } = await profileWith(kind);
      const [firstOfMedia] = await allRetweeters(statusIdOf(item.postUrl));
      await search(page, POST_URL);

      const profileDialog = await openProfile(page, profile);
      await profileDialog.getByRole("button", { name: tileName(item, position), exact: true }).first().click();
      const viewer = page.getByRole("dialog", { name: kind === "video" ? "Video" : "Image" });
      await viewer.getByRole("button", { name: /find retweeters of this post/i }).click();

      await expect(viewer).toBeHidden();
      await expect(profileDialog).toBeHidden();
      await expect(page.getByLabel("Post URL")).toHaveValue(item.postUrl);
      await expect(card(page, firstOfMedia)).toBeVisible();
      await expect(card(page, profile)).toHaveCount(0);
    });
  }

  test("opens media straight from a retweeter's card", async ({ page }) => {
    const { profile, item, position } = await profileWith("image");
    await search(page, POST_URL);

    await card(page, profile).getByRole("button", { name: tileName(item, position), exact: true }).click();
    const viewer = page.getByRole("dialog", { name: "Image" });
    await expect(viewer).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();
  });
});
