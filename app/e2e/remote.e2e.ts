/**
 * P0 journeys through the iPhone remote. Use the simulator built into the app so taps
 * still go through BootsStore, the command queues and each boot's protocol replies.
 */
import { expect } from "@playwright/test";
import { lastReport, openPair, openPhone, test } from "./phone";

test("discover, blink and label both boots on first launch", { tag: "@p0" }, async ({ page }) => {
  await openPhone(page, "");
  await expect(page.getByText("Add a boot to connect it and set it up.")).toBeVisible();

  for (const [boot, side] of [["Firewalker-3ED1", "Left"], ["Firewalker-7B20", "Right"]] as const) {
    await page.getByRole("button", { name: "Add" }).click();
    await page.getByRole("button", { name: /Bluetooth/ }).click();
    await page.getByRole("button", { name: boot }).click();
    await expect(page.getByRole("tab", { name: "Diagnostics" })).toBeDisabled();
    await page.getByRole("button", { name: "Blink" }).click();
    await expect(page.getByRole("button", { name: "Blinking" })).toBeDisabled();
    await page.getByRole("radio", { name: side }).click();
    await expect(page.getByText("Connected", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "‹ Boots" }).click();
    await expect(page.getByRole("button", { name: new RegExp(side + ".*" + boot + ".*Connected") })).toBeVisible();
  }

  await page.getByRole("tab", { name: "Remote" }).click();
  await expect(page.getByRole("tab", { name: "Both" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: /Rainbow pool L R/ })).toBeVisible();
});

test("Both changes the pattern on each boot", { tag: "@p0" }, async ({ page }) => {
  await openPair(page);
  await page.getByRole("button", { name: /Fire stomp/ }).click();
  await expect(page.getByRole("button", { name: /Fire stomp L R/ })).toHaveAttribute("aria-pressed", "true");

  for (const side of ["Left", "Right"] as const) {
    await expect(await lastReport(page, side)).toContainText("Fire stomp");
    await page.getByRole("tab", { name: "Remote" }).click();
  }
});

test("a Left-only pattern change leaves Right on its original pattern", { tag: "@p0" }, async ({ page }) => {
  await openPair(page);
  await page.getByRole("tab", { name: "Left" }).click();
  await page.getByRole("button", { name: /Fire stomp/ }).click();
  await page.getByRole("tab", { name: "Both" }).click();
  await expect(page.getByRole("button", { name: /Fire stomp L / })).toBeVisible();
  await expect(page.getByRole("button", { name: /Rainbow pool R / })).toBeVisible();
  await expect(await lastReport(page, "Left")).toContainText("Fire stomp");
  await page.getByRole("tab", { name: "Remote" }).click();
  await expect(await lastReport(page, "Right")).toContainText("Rainbow pool");
});

test("a brightness drag changes only the selected boot", { tag: "@p0" }, async ({ page }) => {
  await openPair(page);
  await page.getByRole("tab", { name: "Right" }).click();
  const slider = page.getByRole("slider", { name: "Brightness" });
  await expect(slider).toBeInViewport();
  const box = await slider.boundingBox();
  if (!box) throw new Error("The brightness slider is hidden");
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.9, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, y, { steps: 8 });
  await page.mouse.up();

  // Depending on pixel rounding, halfway along the 1–96 track is level 48 or 49.
  await expect(slider).toHaveAttribute("aria-valuenow", /^4[89]$/);
  await expect(await lastReport(page, "Right")).toContainText(/4[89] of 96/);
  await page.getByRole("tab", { name: "Remote" }).click();
  await expect(await lastReport(page, "Left")).toContainText("96 of 96");
});

test("power restores the last pattern after switching the lights off", { tag: "@p0" }, async ({ page }) => {
  await openPair(page);
  const lights = page.getByRole("switch", { name: "Lights" });
  const fire = page.getByRole("button", { name: /Fire stomp L R/ });
  await page.getByRole("button", { name: /Fire stomp/ }).click();
  await expect(fire).toBeVisible();
  await lights.click();
  await expect(lights).not.toBeChecked();
  await expect(await lastReport(page, "Left")).toContainText("Off");

  await page.getByRole("tab", { name: "Remote" }).click();
  await lights.click();
  await expect(lights).toBeChecked();
  await expect(fire).toBeVisible();
  await expect(await lastReport(page, "Left")).toContainText("Fire stomp");
});

test("Both still controls Left when Right is unreachable", { tag: "@p0" }, async ({ page }) => {
  await openPhone(page, "paired=1&offline=1");
  await expect(page.getByRole("status")).toContainText("Reconnecting to Right. Controls apply to the other boot");
  await page.getByRole("button", { name: /Fire stomp/ }).click();
  await expect(page.getByRole("button", { name: /Fire stomp L / })).toBeVisible();
  await page.getByRole("tab", { name: "Right" }).click();
  await expect(page.getByRole("switch", { name: "Lights" })).toBeDisabled();
  await expect(await lastReport(page, "Left")).toContainText("Fire stomp");
});

test("a failed save names the affected boot while Right still saves", { tag: "@p0" }, async ({ page }) => {
  await openPhone(page, "paired=1&save=fail");
  await expect(page.getByRole("button", { name: /Rainbow pool L R/ })).toBeVisible();
  await page.getByRole("button", { name: /Fire stomp/ }).click();
  await expect(page.getByRole("status")).toContainText("Not saved on Left. This won't survive a power cycle.");
  await expect(page.getByRole("button", { name: /Fire stomp L R/ })).toBeVisible();
  await page.getByRole("tab", { name: "Right" }).click();
  await expect(page.getByText("Saved on Right")).toBeVisible();
  await expect(page.getByText(/Not saved/)).toHaveCount(0);
});
