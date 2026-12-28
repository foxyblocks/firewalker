/**
 * P1 configuration and recovery on the bundled remote. Confirm changes after switching
 * screens or targets so a temporary value shown while a command is pending can't pass.
 */
import { expect } from "@playwright/test";
import { lastReport, openBoot, openPair, openPhone, test } from "./phone";

test("turning the cap back on clamps brightness and removes the warning", { tag: "@p1" }, async ({ page }) => {
  await openPair(page);
  const cap = page.getByRole("switch", { name: "Brightness cap" });
  const slider = page.getByRole("slider", { name: "Brightness" });
  const warning = page.getByRole("button", { name: "About the brightness cap" });
  await expect(cap).toBeChecked();
  await expect(slider).toHaveAttribute("aria-valuemax", "96");
  await cap.click();
  await expect(slider).toHaveAttribute("aria-valuemax", "255");
  await warning.click();
  await expect(page.getByRole("tooltip")).toContainText("full white can draw more than USB gives");
  await slider.click();
  await expect(slider).toHaveAttribute("aria-valuenow", /^12[78]$/);

  await cap.click();
  await expect(slider).toHaveAttribute("aria-valuemax", "96");
  await expect(slider).toHaveAttribute("aria-valuenow", "96");
  await expect(warning).toHaveCount(0);
  await expect(await lastReport(page, "Left")).toContainText("96 of 96, capped");
});

test("capture neutral, heel and toe on an uncalibrated boot", { tag: "@p1" }, async ({ page }) => {
  await openPair(page);
  await openBoot(page, "Right");
  const poses = page.getByRole("button", { name: /^Poses/ });
  await poses.click();
  const close = page.getByRole("button", { name: "Close", exact: true });
  const names = ["Neutral", "Heel down", "Toe down"];
  for (const name of names) {
    await page.getByRole("button", { name: "Capture " + name.toLowerCase() }).click();
    await expect(close).toBeDisabled();
    // A three-second countdown precedes the boot's two-second measurement.
    await expect(page.getByRole("button", { name: new RegExp("^" + name + " .*Done") })).toBeVisible({ timeout: 10000 });
  }

  await expect(page.getByText(/All poses are saved/)).toBeVisible();
  await close.click();
  await poses.click();
  for (const name of names) {
    await expect(page.getByRole("button", { name: new RegExp("^" + name + " .*Saved") })).toBeVisible();
  }
});

test("a moving boot keeps its previous neutral and offers a retry", { tag: "@p1" }, async ({ page }) => {
  await openPhone(page, "paired=1&capture=moving");
  await openBoot(page, "Left");
  const poses = page.getByRole("button", { name: /^Poses/ });
  await poses.click();
  const saved = page.getByRole("button", { name: /Neutral .*Saved/ });
  await saved.click();
  const capture = page.getByRole("button", { name: "Capture neutral" });
  await capture.click();
  await expect(page.getByText(/moving too much.*Previous calibration kept/)).toBeVisible({ timeout: 10000 });
  await expect(capture).toBeEnabled();

  await page.getByRole("button", { name: "Close", exact: true }).click();
  await poses.click();
  await saved.click();
  await capture.click();
  await expect(page.getByRole("button", { name: /Hold it in/ })).toBeDisabled();
});

test("adjust LED count, toe and heel on one boot", { tag: "@p1" }, async ({ page }) => {
  await openPair(page);
  await openBoot(page, "Right");
  await page.getByRole("button", { name: /^Strip/ }).click();
  await page.getByRole("button", { name: "LED count down one" }).click();
  await page.getByRole("button", { name: "Toe up one" }).click();
  await page.getByRole("button", { name: "Heel down one" }).click();
  await expect(page.getByRole("slider", { name: "LED count" })).toHaveAttribute("aria-valuenow", "109");
  await expect(page.getByRole("slider", { name: "Toe" })).toHaveAttribute("aria-valuenow", "41");
  await expect(page.getByRole("slider", { name: "Heel" })).toHaveAttribute("aria-valuenow", "89");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("tab", { name: "Diagnostics" }).click();
  const report = page.getByRole("region", { name: "Last reported settings" });
  await expect(report).toContainText("109 LEDs, toe 41, heel 89");
  await expect(report).toContainText(/Yes, [1-9].*since boot/);
});

test("tuning the Right microphone under Both leaves Left alone", { tag: "@p1" }, async ({ page }) => {
  await openPair(page);
  await page.getByRole("button", { name: /^Audio/ }).click();
  const microphones = page.getByRole("radiogroup", { name: "Which boot's microphone" });
  const right = microphones.getByRole("radio", { name: "Right" });
  const left = microphones.getByRole("radio", { name: "Left" });
  await right.click();
  const sensitivity = page.getByRole("slider", { name: "Right audio sensitivity" });
  await sensitivity.press("ArrowRight");
  await expect(sensitivity).toHaveAttribute("aria-valuenow", "66");
  await page.getByRole("button", { name: "Calibrate quiet" }).click();
  await expect(left).toBeDisabled();
  await expect(page.getByText(/Quiet calibrated/)).toBeVisible();
  await expect(page.getByText("Quiet 9, saved")).toBeVisible();

  await left.click();
  await expect(page.getByRole("slider", { name: "Left audio sensitivity" })).toHaveAttribute("aria-valuenow", "65");
  await expect(page.getByText("Quiet 8, saved")).toBeVisible();
  await right.click();
  await expect(sensitivity).toHaveAttribute("aria-valuenow", "66");
  await expect(page.getByText("Quiet 9, saved")).toBeVisible();
});

test("old firmware points to an update and blocks unsupported configuration", { tag: "@p1" }, async ({ page }) => {
  await openPhone(page, "paired=1&proto=0");
  await expect(page.getByText(/Left and Right: update this boot's firmware/)).toBeVisible();
  await page.getByRole("button", { name: /^Audio/ }).click();
  await expect(page.getByText(/Update Left's firmware to tune its microphone/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Calibrate quiet" })).toHaveCount(0);
  await openBoot(page, "Left");
  await expect(page.getByText(/Update Left's firmware to calibrate/)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Poses/ })).toBeDisabled();
  await expect(page.getByRole("button", { name: /^Strip/ })).toBeDisabled();
});
