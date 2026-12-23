import type { Metadata } from "next";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Who retweeted this? — Retweet Viewer",
  description: "Paste a link to a post on X / Twitter to see every profile that reposted it, with their stats and latest media.",
  // X's video CDN (video.twimg.com) answers 403 to a Referer from another
  // site, and <video> has no referrerpolicy attribute: send no Referer off-site.
  referrer: "same-origin",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fontVariables} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-canvas font-sans text-ink">{children}</body>
    </html>
  );
}
