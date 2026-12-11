import { describe, expect, it } from "vitest";
import {
  addWeeks, compareIsoWeeks, currentIsoWeek, formatIsoWeek, isoWeekOf, isoWeekStart, monthGrid,
  parseIsoWeek, toYmd, utcDate, weekDates, weekMonth, weeksInYear,
} from "../src/shared/isoWeek";

describe("isoWeekOf", () => {
  it.each([
    ["2026-12-07", "2026-W50"],
    ["2026-12-13", "2026-W50"],
    ["2026-12-14", "2026-W51"],
    // year boundaries
    ["2020-12-31", "2020-W53"],
    ["2021-01-03", "2020-W53"],
    ["2021-01-04", "2021-W01"],
    ["2024-12-30", "2025-W01"],
    ["2025-12-29", "2026-W01"],
    ["2026-12-31", "2026-W53"],
    ["2027-01-03", "2026-W53"],
    ["2027-01-04", "2027-W01"],
    ["2008-12-29", "2009-W01"],
    ["2010-01-03", "2009-W53"],
  ])("%s is in %s", (ymd, expected) => {
    const [y, m, d] = ymd.split("-").map(Number);
    expect(formatIsoWeek(isoWeekOf(utcDate(y, m - 1, d)))).toBe(expected);
  });
});

describe("weeksInYear", () => {
  it.each([
    [2015, 53], [2019, 52], [2020, 53], [2021, 52], [2024, 52], [2025, 52], [2026, 53], [2027, 52], [2032, 53], [2037, 53],
  ])("%i has %i weeks", (year, n) => {
    expect(weeksInYear(year)).toBe(n);
  });
});

describe("parseIsoWeek", () => {
  it("accepts valid weeks", () => {
    expect(parseIsoWeek("2026-W50")).toEqual({ year: 2026, week: 50 });
    expect(parseIsoWeek("2026-W53")).toEqual({ year: 2026, week: 53 });
    expect(parseIsoWeek("2027-W01")).toEqual({ year: 2027, week: 1 });
  });
  it.each(["2027-W53", "2025-W53", "2026-W00", "2026-W54", "2026-50", "2026-W5", "26-W50", "2026-w50", "", "0999-W01", "2026-W50x"])(
    "rejects %j",
    (v) => expect(parseIsoWeek(v)).toBeNull(),
  );
});

describe("isoWeekStart / weekDates", () => {
  it("returns Monday of the week", () => {
    expect(toYmd(isoWeekStart({ year: 2026, week: 50 }))).toBe("2026-12-07");
    expect(toYmd(isoWeekStart({ year: 2026, week: 1 }))).toBe("2025-12-29");
    expect(toYmd(isoWeekStart({ year: 2020, week: 53 }))).toBe("2020-12-28");
  });
  it("lists seven consecutive days", () => {
    expect(weekDates("2026-W53")).toEqual([
      "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03",
    ]);
  });
  it("throws on invalid weeks", () => {
    expect(() => weekDates("2027-W53")).toThrow(RangeError);
  });
});

describe("addWeeks", () => {
  it("crosses year boundaries in both directions", () => {
    expect(addWeeks("2026-W52", 1)).toBe("2026-W53");
    expect(addWeeks("2026-W53", 1)).toBe("2027-W01");
    expect(addWeeks("2027-W01", -1)).toBe("2026-W53");
    expect(addWeeks("2025-W52", 1)).toBe("2026-W01");
    expect(addWeeks("2026-W01", -1)).toBe("2025-W52");
    expect(addWeeks("2026-W50", 0)).toBe("2026-W50");
    expect(addWeeks("2026-W50", -52)).toBe("2025-W50");
  });
  it("round-trips across many weeks", () => {
    let w = "2019-W01";
    for (let i = 0; i < 600; i++) {
      const next = addWeeks(w, 1);
      expect(addWeeks(next, -1)).toBe(w);
      expect(compareIsoWeeks(next, w)).toBeGreaterThan(0);
      w = next;
    }
  });
});

describe("currentIsoWeek", () => {
  it("uses local calendar date", () => {
    expect(currentIsoWeek(new Date(2026, 11, 12, 0, 16))).toBe("2026-W50");
    expect(currentIsoWeek(new Date(2027, 0, 1, 23, 59))).toBe("2026-W53");
  });
});

describe("monthGrid / weekMonth", () => {
  it("builds Monday-first rows tagged with ISO weeks", () => {
    const rows = monthGrid(2026, 11);
    expect(rows[0].isoWeek).toBe("2026-W49");
    expect(rows[0].cells[0].date).toBe("2026-11-30");
    expect(rows[0].cells[0].inMonth).toBe(false);
    expect(rows.at(-1)!.isoWeek).toBe("2026-W53");
    expect(rows.every((r) => r.cells.length === 7)).toBe(true);
  });
  it("assigns a week to the month of its Thursday", () => {
    expect(weekMonth("2026-W53")).toEqual({ year: 2026, monthIndex: 11 });
    expect(weekMonth("2026-W01")).toEqual({ year: 2026, monthIndex: 0 });
  });
});
