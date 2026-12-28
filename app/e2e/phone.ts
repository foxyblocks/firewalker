/**
 * Start the bundled phone remote through its public fake-boot scenarios. Each page gets
 * fresh in-memory boots. Unless a sync test supplies a catalog, exercise offline startup
 * so the current pattern library can't affect an unrelated control test.
 */
import { writeFile } from "node:fs/promises";
import { expect, test as base, type Page } from "@playwright/test";
import type { CatalogJson } from "../../shared/patternCatalog";

// Surface uncaught app errors even if the last assertion passes. When measuring
// coverage, save one file per test before Playwright disposes the page.
export const test = base.extend({
  page: async ({ page }, use, info) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await use(page);
    if (info.status !== "passed") return;
    expect(errors, "Uncaught errors in the remote").toEqual([]);
    if (!process.env.PHONE_COVERAGE) return;
    const data = await page.evaluate(() => JSON.stringify(Reflect.get(window, "__coverage__")));
    if (!data) throw new Error("Missing instrumentation in the phone bundle");
    await writeFile(info.outputPath("coverage.json"), data);
  },
});

/** A pending catalog lets a test choose when a download finishes relative to a tap. */
export async function openPhone(page: Page, query = "paired=1", catalog?: Promise<CatalogJson>) {
  await page.route("**/catalog.json", async (route) => {
    if (catalog) await route.fulfill({ json: await catalog });
    else await route.fulfill({ status: 503 });
  });
  await page.goto("/?boot=fake&" + query);
  await expect(page.getByText("Simulated boots, not real ones")).toBeVisible();
}

/** The two links come online independently. Wait for both before issuing a Both command. */
export async function openPair(page: Page) {
  await openPhone(page);
  await expect(page.getByRole("button", { name: /Rainbow pool L R/ })).toBeVisible();
}

/** The audio panel has its own Left/Right choice independent of the remote's target. */
export function bootTarget(page: Page, name: "Both" | "Left" | "Right") {
  return page.getByRole("radiogroup", { name: "What a tap controls" }).getByRole("radio", { name });
}

export async function openBoot(page: Page, side: "Left" | "Right") {
  await page.getByRole("tab", { name: "Boots" }).click();
  await page.getByRole("button", { name: new RegExp("^" + side + " .*Connected") }).click();
}

/** Read the boot's last report in Diagnostics, bypassing the remote's optimistic display. */
export async function lastReport(page: Page, side: "Left" | "Right") {
  await openBoot(page, side);
  await page.getByRole("tab", { name: "Diagnostics" }).click();
  return page.getByRole("region", { name: "Last reported settings" });
}
