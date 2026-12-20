import { defineConfig } from "@playwright/test";
const external = process.env.SITE_URL;
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: 45000,
  use: {
    baseURL: external || "http://127.0.0.1:4173/money-brackets/",
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
    trace: "off",
  },
  webServer: external
    ? undefined
    : {
        command: "npm run preview -- --host 127.0.0.1 --strictPort",
        url: "http://127.0.0.1:4173/money-brackets/",
        reuseExistingServer: false,
      },
});
