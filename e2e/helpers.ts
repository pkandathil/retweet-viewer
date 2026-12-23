/**
 * The e2e server runs on the mock source (see playwright.config.ts), which is
 * deterministic, so tests work out what to expect from the same mock code.
 */
import { expect, type Page } from "@playwright/test";
import { ERROR_COPY } from "../src/lib/errors";
import { mockSource } from "../src/lib/source";
import type { LookupErrorCode, MediaItem, Profile } from "../src/lib/types";

export const POST_ID = "1870000000000000000";
export const POST_URL = `https://x.com/someone/status/${POST_ID}`;

/** Every retweeter the mock returns for a status id, all pages. */
export async function allRetweeters(statusId: string): Promise<Profile[]> {
  const profiles: Profile[] = [];
  let cursor: string | null = null;
  do {
    const page = await mockSource.getRetweeters({ handle: "someone", statusId }, cursor);
    profiles.push(...page.profiles);
    cursor = page.nextCursor;
  } while (cursor);
  return profiles;
}

export async function mediaTotal(handle: string): Promise<number> {
  return (await mockSource.getProfileMedia(handle, null)).total ?? 0;
}

export function statusIdOf(postUrl: string): string {
  return postUrl.match(/status\/(\d+)/)![1];
}

/** The first profile on the first page whose card shows a media item of this kind. */
export async function profileWith(kind: MediaItem["kind"]): Promise<{ profile: Profile; item: MediaItem; position: number }> {
  const firstPage = (await allRetweeters(POST_ID)).slice(0, 9);
  for (const profile of firstPage) {
    const index = profile.recentMedia.findIndex((m) => m.kind === kind);
    if (index >= 0) return { profile, item: profile.recentMedia[index], position: index + 1 };
  }
  throw new Error(`No profile on the first page has a ${kind}`);
}

export async function search(page: Page, url: string) {
  await page.getByLabel("Post URL").fill(url);
  await page.getByRole("button", { name: /find retweeters/i }).click();
}

export async function expectError(page: Page, code: LookupErrorCode) {
  // Not Next's route announcer, which is also an alert.
  const alert = page.getByRole("alert").filter({ hasText: ERROR_COPY[code].title });
  await expect(alert).toBeVisible();
  await expect(alert).toContainText(ERROR_COPY[code].body);
}

/** The retweeters' cards on the results page. */
export function profileCards(page: Page) {
  return page.getByRole("article");
}

/** A profile's card on the results page, by the name heading inside it. */
export function card(page: Page, profile: Profile) {
  return page.getByRole("article").filter({ has: page.getByRole("heading", { name: profile.name, exact: true }) }).filter({
    hasText: `@${profile.handle}`,
  });
}
