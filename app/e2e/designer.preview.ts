/**
 * Exercise the branch catalog, shared simulated boots and editor together.
 * These journeys run against the same static build as a pull request preview.
 */
import { expect } from "@playwright/test";
import { test } from "./phone";

test.beforeEach(async ({ page }) => {
  await page.goto("/?boot=fake&paired=1&mobile=designer");
  await page.getByRole("button", { name: /Comet 3 layers/i }).click();
});

test("motion, audio and stomp stay beside the preview while editing", async ({ page }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const boot = button("Expand boot preview");
  const rect = await boot.boundingBox();
  expect(rect).toBeTruthy();
  for (const label of ["Motion", "Audio Off", "Stomp"]) {
    const box = await button(label).boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(rect!.x + rect!.width);
    expect(box!.y).toBeGreaterThanOrEqual(rect!.y);
    expect(box!.y + box!.height).toBeLessThanOrEqual(rect!.y + rect!.height + 1);
  }
  await page.getByRole("combobox", { name: "Boot view" }).selectOption("side");
  await boot.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("radio", { name: "Side" })).toBeChecked();
  await dialog.getByRole("button", { name: "Walk" }).click();
  await button("Close").click();
  await expect(button("Walking")).toBeVisible();
  await button("Stomp").click();
  await button("Audio Off").click();
  await dialog.getByRole("radio", { name: "Level" }).click();
  await dialog.getByRole("switch", { name: "Brightness" }).click();
  await expect(dialog.getByText("At this level · 65%")).toBeVisible();
  await button("Done").click();
  await expect(button("Audio response Brightness")).toBeVisible();
});

test("adding, removing and undoing a layer survives tab changes", async ({ page }) => {
  await page.getByRole("button", { name: "Add layer" }).click();
  await page.getByRole("button", { name: /^Sparkle/i }).click();
  const remove = page.getByRole("button", { name: "Remove Sparkle" });
  await remove.click();
  await page.getByRole("button", { name: "Remove layer" }).click();
  await expect(remove).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("tab", { name: "Boots" }).click();
  await page.getByRole("tab", { name: "Designer" }).click();
  await expect(remove).toBeVisible();
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(remove).toHaveCount(0);
});

test("Live requires confirmation and follows only the selected boot until leaving", async ({ page }) => {
  const live = page.getByRole("radio", { name: "Live" });
  await live.click();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("radio", { name: "Simulation" })).toBeChecked();
  await live.click();
  await page.getByRole("radio", { name: "Left" }).click();
  await page.getByRole("button", { name: "Start live edits" }).click();
  await expect(live).toBeChecked();
  await expect(page.getByRole("button", { name: "Motion" })).toHaveCount(0);
  await expect(page.getByText("Up to date")).toBeVisible();
  await page.getByRole("slider", { name: "Count" }).press("ArrowRight");
  await expect(page.getByText("Changes pending")).toBeVisible();
  await expect(page.getByText("Up to date")).toBeVisible();
  await page.getByRole("tab", { name: "Remote" }).click();
  await expect(page.getByRole("button", { name: /My comet.*Not on Right/i })).toBeVisible();
  await page.getByRole("tab", { name: "Designer" }).click();
  await expect(page.getByRole("radio", { name: "Simulation" })).toBeChecked();
  await expect(page.getByRole("slider", { name: "Count" })).toHaveAttribute("aria-valuenow", "3");
});

test("a one-time send leaves Simulation selected", async ({ page }) => {
  await page.getByRole("button", { name: "Send once" }).click();
  const send = page.getByRole("dialog", { name: "Send once" });
  await send.getByRole("radio", { name: "Right" }).click();
  await send.getByRole("button", { name: "Send once" }).click();
  await expect(send.getByRole("status")).toHaveText(/Sent My comet to Right/i);
  await send.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("radio", { name: "Simulation" })).toBeChecked();
  await expect(page.getByRole("button", { name: "Stomp", exact: true })).toBeVisible();
});
