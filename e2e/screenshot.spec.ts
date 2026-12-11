import { expect, test } from "@playwright/test";

test("preview screenshot of the current week", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("spread")).toBeVisible();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(400); // let the settle animation finish
  await page.screenshot({ path: process.env.PREVIEW_PATH ?? "preview.png", fullPage: true });
});
