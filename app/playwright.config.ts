/**
 * Exercise the bundle Capacitor ships, with the same small and large phone sizes as
 * Storybook. A dedicated preview server keeps a running desktop workspace out of the tests.
 */
import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:5197";
const config = process.env.PHONE_COVERAGE ? "--config e2e/coverage.config.ts" : "";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  outputDir: "./output/playwright",
  fullyParallel: true,
  workers: 4,
  forbidOnly: !!process.env.CI,
  webServer: {
    command: `bun run build:native ${config} && bun run vite preview --mode native ${config} --host 127.0.0.1 --port 5197 --strictPort`,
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
