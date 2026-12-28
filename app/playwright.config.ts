/**
 * WebKit exercises the Capacitor remote and the simulated branch preview
 * on different ports. Coverage runs both suites together so the app report
 * includes the mobile editor without adding it to the native bundle.
 */
import { defineConfig } from "@playwright/test";

const config = process.env.PHONE_COVERAGE ? "--config e2e/coverage.config.ts" : "";
const remote = {
  prefix: "",
  testMatch: "**/*.e2e.ts",
  url: "http://127.0.0.1:5197",
  command: `bun run build:native ${config} && bun run vite preview --mode native ${config} --host 127.0.0.1 --port 5197 --strictPort`,
};
const designer = {
  prefix: "designer-",
  testMatch: "**/*.preview.ts",
  url: "http://127.0.0.1:5198",
  command: `VERCEL_ENV=preview bun run vite build ${config} --outDir output/mobile && bun run vite preview --outDir output/mobile --host 127.0.0.1 --port 5198 --strictPort`,
};
const suites = process.env.DESIGNER_PREVIEW === "1" ? [designer] : config ? [remote, designer] : [remote];

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./output/playwright",
  fullyParallel: true,
  workers: 4,
  forbidOnly: !!process.env.CI,
  webServer: suites.map(({ command, url }) => ({ command, url })),
  use: {
    browserName: "webkit",
    isMobile: true,
    hasTouch: true,
    trace: "retain-on-failure",
  },
  projects: suites.flatMap(({ prefix, url: baseURL, testMatch }) => [
    { name: prefix + "small", testMatch, use: { baseURL, viewport: { width: 375, height: 667 } } },
    { name: prefix + "large", testMatch, use: { baseURL, viewport: { width: 430, height: 932 } } },
  ]),
});
