import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    // Never call the real (paid) API from tests, even if the key is exported in the shell.
    // Quiet logs; tests that check logging capture them (src/test/logs.ts).
    env: { SOCIALDATA_API_KEY: "", LOG_LEVEL: "silent", LOG_FORMAT: "json" },
  },
});
