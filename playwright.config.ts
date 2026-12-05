import { defineConfig, devices } from "@playwright/test";

const existingServer = process.env.PLAYWRIGHT_BASE_URL;

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  use: { baseURL: existingServer ?? "http://127.0.0.1:3218" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit-iphone", use: { ...devices["iPhone 13"] } },
  ],
  webServer: existingServer ? undefined : {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3218",
    url: "http://127.0.0.1:3218",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
