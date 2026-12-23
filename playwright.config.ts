import { defineConfig, devices } from "@playwright/test";

// Its own port, so it never reuses a `npm run dev` that may have a real key.
const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `npx next dev --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      // Never call the real (paid) API: an empty key beats the one in
      // .env.local, and the dev server falls back to the mock source.
      SOCIALDATA_API_KEY: "",
      LOG_LEVEL: "warn",
      // Its own build folder, so it can run while `npm run dev` is open.
      NEXT_DIST_DIR: ".next-e2e",
    },
  },
});
