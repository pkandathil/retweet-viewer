const full = new Intl.NumberFormat("en-US");
const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/**
 * Counts under 10,000 are shown in full ("8,901"); larger ones are compacted
 * ("12.4K", "104K", "1.2M").
 */
export function formatCount(n: number): string {
  return n < 10_000 ? full.format(n) : compact.format(n);
}

/** 74 → "1:14" */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(s / 60);
  const seconds = String(s % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

/** "Ada Lovelace" → "AL"; falls back to the handle. */
export function initialsOf(name: string, handle: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters =
    words.length >= 2 ? words[0][0] + words[words.length - 1][0] : (words[0] ?? handle).slice(0, 2);
  return letters.toUpperCase();
}
