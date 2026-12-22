/**
 * Deterministic fake data, used by the mock data source and by Storybook.
 * Same input → same output, so stories and screenshots are stable.
 * Runs in the browser and on the server (no Node APIs).
 */
import type { MediaItem, Profile } from "../types";

export const PLACEHOLDER_COLORS = [
  "#9FBBBE",
  "#EBD9AF",
  "#00B5AD",
  "#FFB27A",
  "#C9D3E3",
  "#A8E6DC",
  "#F3C969",
  "#7FA4A8",
  "#E8C7A0",
];

const FIRST = ["Ada", "Ravi", "Mina", "Theo", "Lena", "Kofi", "Iris", "Mateo", "Noor", "Jun", "Sade", "Owen", "Priya", "Lars", "Yuki", "Elif"];
const LAST = ["Okafor", "Lindqvist", "Patel", "Moreau", "Tanaka", "Silva", "Novak", "Haddad", "Reyes", "Kim", "Brennan", "Adeyemi", "Kowalski", "Rossi", "Nguyen", "Fischer"];
const DURATIONS = [14, 62, 38, 9, 127, 45];

/** Small seeded PRNG (mulberry32). */
export function seededRandom(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rand: () => number, list: readonly T[]): T {
  return list[Math.floor(rand() * list.length)];
}

/** A count spread across orders of magnitude, like real follower counts. */
function skewedCount(rand: () => number, max: number): number {
  return Math.floor(Math.pow(10, rand() * Math.log10(max)));
}

export function mockMediaItem(handle: string, index: number): MediaItem {
  const rand = seededRandom(`${handle}:media:${index}`);
  const isVideo = rand() < 0.22;
  return {
    id: `${handle}-m${index}`,
    kind: isVideo ? "video" : "image",
    postUrl: `https://x.com/${handle}/status/187${String(index * 7919 + handle.length).padStart(16, "0")}`,
    placeholderColor: pick(rand, PLACEHOLDER_COLORS),
    width: isVideo ? 1280 : 1200,
    height: isVideo ? 720 : 900,
    durationSeconds: isVideo ? pick(rand, DURATIONS) : undefined,
  };
}

/** Total media posts a mock profile has. */
export function mockMediaTotal(handle: string): number {
  return 12 + Math.floor(seededRandom(`${handle}:total`)() * 48);
}

export function mockMediaPage(handle: string, offset: number, limit: number): MediaItem[] {
  const total = mockMediaTotal(handle);
  const end = Math.min(total, offset + limit);
  const items: MediaItem[] = [];
  for (let i = offset; i < end; i++) items.push(mockMediaItem(handle, i));
  return items;
}

export function mockProfile(postSeed: string, index: number): Profile {
  const rand = seededRandom(`${postSeed}:profile:${index}`);
  const first = pick(rand, FIRST);
  const last = pick(rand, LAST);
  const handle = `${first}_${last}`.toLowerCase().slice(0, 12) + (index % 100);
  return {
    id: `${postSeed}-${index}`,
    name: `${first} ${last}`,
    handle,
    profileUrl: `https://x.com/${handle}`,
    avatarColor: pick(rand, PLACEHOLDER_COLORS),
    followers: skewedCount(rand, 250_000),
    following: skewedCount(rand, 4_000),
    tweets: skewedCount(rand, 60_000),
    recentMedia: mockMediaPage(handle, 0, 9),
  };
}

export function mockProfiles(count: number, postSeed = "story"): Profile[] {
  return Array.from({ length: count }, (_, i) => mockProfile(postSeed, i));
}
