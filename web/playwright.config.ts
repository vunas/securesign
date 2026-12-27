import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://localhost:3024";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    ...devices["Desktop Chrome"],
  },
  webServer: [
    {
      command: "node tests/e2e/mock-api-server.mjs",
      url: "http://127.0.0.1:8124/health",
      reuseExistingServer: false,
      timeout: 30_000,
      env: { MOCK_API_PORT: "8124" },
    },
    {
      command: "pnpm exec next dev --hostname localhost --port 3024",
      url: baseURL,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        INTERNAL_API_URL: "http://127.0.0.1:8124",
        NEXT_PUBLIC_API_URL: "http://127.0.0.1:8124",
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  ],
});
