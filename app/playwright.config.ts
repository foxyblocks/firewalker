/**
 * Exercise the Capacitor bundle or, separately, the mobile Designer's PR
 * preview. Both run at the same two phone sizes. Keep the preview build
 * outside dist-native so it can never get copied into the packaged app.
 */
import { defineConfig } from "@playwright/test";

const designer = process.env.DESIGNER_PREVIEW === "1";
const port = designer ? 5198 : 5197;
const baseURL = `http://127.0.0.1:${port}`;
const config = process.env.PHONE_COVERAGE ? "--config e2e/coverage.config.ts" : "";

export default defineConfig({
  testDir: "./e2e",
  testMatch: designer ? "**/*.preview.ts" : "**/*.e2e.ts",
  outputDir: "./output/playwright",
  fullyParallel: true,
  workers: 4,
  forbidOnly: !!process.env.CI,
  webServer: {
    command: designer
      ? `VERCEL_ENV=preview bun run vite build --outDir output/mobile && bun run vite preview --outDir output/mobile --host 127.0.0.1 --port ${port} --strictPort`
      : `bun run build:native ${config} && bun run vite preview --mode native ${config} --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
  },
  use: {
    baseURL,
    browserName: "webkit",
    isMobile: true,
    hasTouch: true,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "small", use: { viewport: { width: 375, height: 667 } } },
    { name: "large", use: { viewport: { width: 430, height: 932 } } },
  ],
});
