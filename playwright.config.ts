import { defineConfig } from "@playwright/test";

const PORT = 3100;
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  workers: 1,
  use: { baseURL: `http://localhost:${PORT}`, trace: "off" },
  webServer: {
    command: `pnpm exec next dev -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { MOCK_AI: "1", SITE_PASSWORD: "", NEXT_PUBLIC_ALIGNMENT_DEBOUNCE_MS: "300", AI_HOURLY_LIMIT: "100000" },
  },
});
