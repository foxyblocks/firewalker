/**
 * The browser stands in for Capacitor's catalog download. Use real compiled recipes
 * with predictable names and slot counts even as more patterns are added to main.
 */
import { resolve } from "node:path";
import { expect } from "@playwright/test";
import { buildCatalog } from "../../designer/server/catalog";
import type { CatalogJson } from "../../shared/patternCatalog";
import { lastReport, openPhone, test } from "./phone";

async function twoPatterns() {
  const catalog = await buildCatalog(resolve("../patterns"), "e2e");
  catalog.patterns = catalog.patterns.filter(({ name }) => name === "comet" || name === "starfield");
  expect(catalog.patterns.map(({ name }) => name)).toEqual(["comet", "starfield"]);
  return catalog;
}

test("new patterns sync to both boots without switching the running pattern", { tag: "@p0" }, async ({ page }) => {
  // Deliver the catalog only after both boots are already running a non-default pattern.
  let publish!: (catalog: CatalogJson) => void;
  const download = new Promise<CatalogJson>((resolve) => { publish = resolve; });
  await openPhone(page, "paired=1", download);
  await expect(page.getByRole("button", { name: /Rainbow pool L R/ })).toBeVisible();
  await page.getByRole("button", { name: /Fire stomp/ }).click();
  const running = page.getByRole("button", { name: /Fire stomp L R/ });
  await expect(running).toBeVisible();
  await expect(page.getByRole("button", { name: /Comet/ })).toHaveCount(0);

  publish(await twoPatterns());
  for (const side of ["Left", "Right"]) {
    await page.getByRole("tab", { name: side }).click();
    await expect(page.getByRole("button", { name: /Comet/ })).toBeEnabled();
    await expect(page.getByRole("button", { name: /Starfield/ })).toBeEnabled();
  }
  await page.getByRole("tab", { name: "Both" }).click();
  await expect(running).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/Syncing patterns/)).toHaveCount(0);
});

test("full slots explain the missing pattern and existing controls still work", { tag: "@p1" }, async ({ page }) => {
  await openPhone(page, "paired=1&slots=1", twoPatterns());
  await expect(page.getByText(/Left and Right are out of pattern slots, so 1 pattern from main didn't fit/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Starfield/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Comet/ })).toBeVisible();
  await page.getByRole("button", { name: /Fire stomp/ }).click();
  await expect(page.getByRole("button", { name: /Fire stomp L R/ })).toBeVisible();
  await expect(await lastReport(page, "Right")).toContainText("Fire stomp");
});
