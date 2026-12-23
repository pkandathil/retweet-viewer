import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The e2e tests run their own dev server next to `npm run dev`, which Next
  // only allows with a separate build folder (see playwright.config.ts).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  cacheComponents: true,
  images: {
    // Avatars and media thumbnails from X's CDN, once a real data source is wired in.
    remotePatterns: [
      { protocol: "https", hostname: "pbs.twimg.com" },
      { protocol: "https", hostname: "video.twimg.com" },
    ],
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
