import { expect, type Page, type Response } from "@playwright/test";

/** Resolves when the next successful write (POST/PATCH/PUT/DELETE) to the API finishes. */
export function nextSave(page: Page, method?: string): Promise<Response> {
  return page.waitForResponse(
    (r) => r.url().includes("/api/") && r.request().method() !== "GET" && (!method || r.request().method() === method) && r.ok(),
  );
}

export async function openWeek(page: Page, iso: string) {
  await page.goto(`/week/${iso}`);
  await expect(page.getByTestId("week-label")).toHaveText(iso);
  await expect(page.getByTestId("spread")).toHaveAttribute("data-week", iso);
}

export async function addDayEntry(page: Page, dayName: string, text: string) {
  const input = page.getByLabel(`New entry for ${dayName}`, { exact: true });
  await input.fill(text);
  const saved = nextSave(page, "POST");
  await input.press("Enter");
  await saved;
}
