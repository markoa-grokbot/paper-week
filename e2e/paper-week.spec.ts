import { expect, test } from "@playwright/test";
import { addWeeks, currentIsoWeek } from "../src/shared/isoWeek";
import { addDayEntry, nextSave, openWeek } from "./helpers";

test.describe("Paper Week spread", () => {
  test("renders the current week as a two-page spread with seeded data", async ({ page }) => {
    const current = currentIsoWeek();
    await page.goto("/");
    await expect(page).toHaveURL(new RegExp(`/week/${current}$`));
    await expect(page.getByTestId("spread")).toBeVisible();
    await expect(page.getByTestId("left-page")).toBeVisible();
    await expect(page.getByTestId("right-page")).toBeVisible();
    await expect(page.getByTestId("week-label")).toHaveText(current);
    await expect(page.getByTestId("left-page").locator("header").getByText(current.slice(5), { exact: true })).toHaveCount(1);
    for (let d = 0; d < 7; d++) await expect(page.getByTestId(`day-${d}`)).toBeVisible();
    await expect(page.getByTestId("day-6").locator(".band-wd")).toHaveText("Sun");
    await expect(page.getByLabel("Priority 1", { exact: true })).toHaveValue("Publish launch post");
    await expect(page.getByLabel("Habit name 1", { exact: true })).toHaveValue("Walk 30 min");
    await expect(page.getByTestId("quote")).not.toBeEmpty();
    await expect(page.getByTestId("mini-calendar").locator("tr.is-active")).toHaveCount(1);
    await expect(page.getByTestId("carry-count")).toBeVisible();
  });

  test("shows one compact week label beside the displayed date range", async ({ page }) => {
    await openWeek(page, "2026-W50");
    const header = page.getByTestId("left-page").locator("header");
    await expect(header.getByText("W50", { exact: true })).toHaveCount(1);
    await expect(header.getByText("W50", { exact: true })).toHaveAttribute("title", "ISO week 50");
    await expect(header).toContainText("Dec 7 – 13, 2026");
  });

  test("day entries persist across reloads, including checks and deletes", async ({ page }) => {
    await openWeek(page, "2031-W10");
    await addDayEntry(page, "Monday", "Buy clay");
    await addDayEntry(page, "Monday", "Call the kiln tech");
    await addDayEntry(page, "Saturday", "Market");
    await expect(page.getByLabel("New entry for Saturday", { exact: true })).toBeFocused();

    const saved = nextSave(page, "PATCH");
    await page.getByLabel("Mark Monday entry 1 done", { exact: true }).click();
    await saved;

    await page.reload();
    await expect(page.getByLabel("Monday entry 1", { exact: true })).toHaveValue("Buy clay");
    await expect(page.getByLabel("Monday entry 2", { exact: true })).toHaveValue("Call the kiln tech");
    await expect(page.getByLabel("Saturday entry 1", { exact: true })).toHaveValue("Market");
    await expect(page.getByLabel("Mark Monday entry 1 done", { exact: true })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByLabel("Mark Monday entry 2 done", { exact: true })).toHaveAttribute("aria-checked", "false");

    // edit in place
    const edit = page.getByLabel("Monday entry 2", { exact: true });
    await edit.fill("Call the kiln tech at 10");
    const patched = nextSave(page, "PATCH");
    await edit.press("Tab");
    await patched;

    // delete via the × button
    const deleted = nextSave(page, "DELETE");
    await page.getByTestId("day-5").hover();
    await page.getByLabel("Delete Saturday entry 1", { exact: true }).click();
    await deleted;

    await page.reload();
    await expect(page.getByLabel("Monday entry 2", { exact: true })).toHaveValue("Call the kiln tech at 10");
    await expect(page.getByLabel("Saturday entry 1", { exact: true })).toHaveCount(0);
    await expect(page.getByTestId("save-status")).toHaveText("All saved");
  });

  test("priorities, notes and mood stamps persist across reloads", async ({ page }) => {
    await openWeek(page, "2031-W11");
    const p1 = page.getByLabel("Priority 1", { exact: true });
    await p1.fill("Finish the glaze tests");
    let saved = nextSave(page, "PATCH");
    await p1.press("Tab");
    await saved;
    saved = nextSave(page, "PATCH");
    await page.getByLabel("Mark Priority 2 done", { exact: true }).click();
    await saved;

    const note = page.getByLabel("New note", { exact: true });
    await note.fill("A slow, good week.");
    saved = nextSave(page, "POST");
    await note.press("Enter");
    await saved;
    const n1 = page.getByLabel("Note 1", { exact: true });
    await expect(n1).toHaveValue("A slow, good week.");
    await n1.click();
    await n1.press("End");
    await n1.pressSequentially(" More paper, fewer tabs.");
    saved = nextSave(page, "PATCH");
    await n1.blur();
    await saved;

    saved = nextSave(page, "PUT");
    await page.getByLabel("Wednesday mood: none", { exact: true }).click();
    await saved;

    await page.reload();
    await expect(page.getByLabel("Priority 1", { exact: true })).toHaveValue("Finish the glaze tests");
    await expect(page.getByLabel("Mark Priority 2 done", { exact: true })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByLabel("Note 1", { exact: true })).toHaveValue("A slow, good week. More paper, fewer tabs.");
    await expect(page.getByLabel("Wednesday mood: Great", { exact: true })).toBeVisible();
  });

  test("habits can be added, toggled, renamed and removed", async ({ page }) => {
    await openWeek(page, "2031-W12");
    const add = page.getByLabel("New habit", { exact: true });
    await add.fill("Stretch");
    let saved = nextSave(page, "POST");
    await add.press("Enter");
    await saved;

    saved = nextSave(page, "PUT");
    await page.getByLabel("Stretch on Wednesday", { exact: true }).click();
    await saved;
    saved = nextSave(page, "PUT");
    await page.getByLabel("Stretch on Sunday", { exact: true }).click();
    await saved;

    const count = await page.locator("input[aria-label^='Habit name']").count();
    const name = page.getByLabel(`Habit name ${count}`, { exact: true });
    await expect(name).toHaveValue("Stretch");
    await name.fill("Stretch 10 min");
    saved = nextSave(page, "PATCH");
    await name.press("Enter");
    await saved;

    await page.reload();
    await expect(page.getByLabel(`Habit name ${count}`, { exact: true })).toHaveValue("Stretch 10 min");
    await expect(page.getByLabel("Stretch 10 min on Wednesday", { exact: true })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByLabel("Stretch 10 min on Sunday", { exact: true })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByLabel("Stretch 10 min on Monday", { exact: true })).toHaveAttribute("aria-checked", "false");

    saved = nextSave(page, "DELETE");
    await page.getByLabel("Delete habit Stretch 10 min", { exact: true }).click();
    await saved;
    await page.reload();
    await expect(page.getByLabel("Stretch 10 min on Wednesday", { exact: true })).toHaveCount(0);
  });

  test("week navigation with keys, buttons, mini calendar and across years", async ({ page }) => {
    await openWeek(page, "2031-W20");
    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("week-label")).toHaveText("2031-W21");
    await expect(page).toHaveURL(/\/week\/2031-W21$/);
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByTestId("week-label")).toHaveText("2031-W19");

    await page.getByRole("button", { name: "Next week" }).click();
    await expect(page.getByTestId("week-label")).toHaveText("2031-W20");
    await page.getByRole("button", { name: "Previous week" }).click();
    await expect(page.getByTestId("week-label")).toHaveText("2031-W19");

    // arrow keys are ignored while typing
    await page.getByLabel("New entry for Tuesday", { exact: true }).click();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("week-label")).toHaveText("2031-W19");
    await page.getByLabel("New entry for Tuesday", { exact: true }).blur();

    await page.goBack();
    await expect(page.getByTestId("week-label")).toHaveText("2031-W20");

    await page.getByRole("button", { name: "Today" }).click();
    await expect(page.getByTestId("week-label")).toHaveText(currentIsoWeek());

    await openWeek(page, "2026-W53");
    const header = page.getByTestId("left-page").locator("header");
    await expect(header.getByText("W53", { exact: true })).toHaveCount(1);
    await expect(header).toContainText("Dec 28, 2026 – Jan 3, 2027");
    await expect(page.getByTestId("day-6")).toHaveAttribute("data-date", "2027-01-03");
    let releaseWeek!: () => void;
    const pendingWeek = new Promise<void>((resolve) => { releaseWeek = resolve; });
    await page.route("**/api/weeks/2027-W01", async (route) => {
      await pendingWeek;
      await route.continue();
    });
    const requestedWeek = page.waitForRequest("**/api/weeks/2027-W01");
    await page.getByRole("button", { name: "Next week" }).click();
    await requestedWeek;
    await expect(page).toHaveURL(/\/week\/2027-W01$/);
    await expect(header.getByText("W53", { exact: true })).toHaveCount(1);
    await expect(header.getByText("W53", { exact: true })).toHaveAttribute("title", "ISO week 53");
    await expect(header).toContainText("Dec 28, 2026 – Jan 3, 2027");
    releaseWeek();
    await expect(page.getByTestId("week-label")).toHaveText("2027-W01");
    await expect(header.getByText("W01", { exact: true })).toHaveCount(1);
    await expect(header.getByText("W01", { exact: true })).toHaveAttribute("title", "ISO week 1");
    await expect(header.getByText("W53", { exact: true })).toHaveCount(0);
    await expect(header).toContainText("Jan 4 – 10, 2027");

    await page.getByLabel("Go to week 2027-W03", { exact: true }).click();
    await expect(page.getByTestId("week-label")).toHaveText("2027-W03");
  });

  test("carry over pulls unchecked items forward exactly once", async ({ page }) => {
    await openWeek(page, "2032-W05");
    await addDayEntry(page, "Thursday", "Call the landlord");
    await addDayEntry(page, "Friday", "Gym");
    let saved = nextSave(page, "PATCH");
    await page.getByLabel("Mark Friday entry 1 done", { exact: true }).click();
    await saved;
    const p1 = page.getByLabel("Priority 1", { exact: true });
    await p1.fill("Hire a designer");
    saved = nextSave(page, "PATCH");
    await p1.press("Tab");
    await saved;

    await page.getByRole("button", { name: "Next week" }).click();
    await expect(page.getByTestId("week-label")).toHaveText("2032-W06");
    await expect(page.getByTestId("carry-count")).toHaveText("2");

    saved = nextSave(page, "POST");
    await page.getByRole("button", { name: "Carry over" }).click();
    await saved;
    await expect(page.getByTestId("toast")).toContainText("Carried 2 items");
    await expect(page.getByLabel("Monday entry 1", { exact: true })).toHaveValue("Call the landlord");
    await expect(page.getByLabel("Priority 1", { exact: true })).toHaveValue("Hire a designer");
    await expect(page.getByRole("button", { name: "Carry over" })).toBeDisabled();

    const again = await page.request.post("/api/weeks/2032-W06/carryover");
    expect((await again.json()).carried).toBe(0);

    await page.reload();
    await expect(page.locator("input[aria-label^='Monday entry']")).toHaveCount(1);
    await expect(page.locator("input[aria-label^='Friday entry']")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Carry over" })).toBeDisabled();
  });

  test("search finds entries across weeks and jumps to the week", async ({ page }) => {
    await openWeek(page, "2033-W07");
    await addDayEntry(page, "Wednesday", "Order zanzibar glaze samples");

    await page.goto("/");
    await expect(page.getByTestId("spread")).toBeVisible();
    await page.keyboard.press("/");
    const input = page.getByRole("dialog").getByLabel("Search all weeks", { exact: true });
    await expect(input).toBeFocused();
    await input.fill("zanzibar");
    const result = page.getByTestId("search-result");
    await expect(result).toHaveCount(1);
    await expect(result).toContainText("2033-W07");
    await input.press("Enter");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).toHaveURL(/\/week\/2033-W07$/);
    await expect(page.getByLabel("Wednesday entry 1", { exact: true })).toHaveValue("Order zanzibar glaze samples");

    // Ctrl/Cmd+K also opens it, and it searches seeded notes
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("dialog").getByLabel("Search all weeks", { exact: true }).fill("Wednesday mornings");
    await expect(page.getByTestId("search-result").first()).toContainText(addWeeks(currentIsoWeek(), -1));
    await page.getByTestId("search-result").first().click();
    await expect(page.getByTestId("week-label")).toHaveText(addWeeks(currentIsoWeek(), -1));
  });

  test("health and API are served by the same production server", async ({ request }) => {
    const health = await request.get("/healthz");
    expect(health.ok()).toBe(true);
    expect(await health.json()).toMatchObject({ status: "ok", db: "ok" });
    expect((await request.get("/api/weeks/2027-W53")).status()).toBe(400);
    const deep = await request.get("/week/2030-W01");
    expect(deep.ok()).toBe(true);
    expect(await deep.text()).toContain('<div id="root">');
  });
});
