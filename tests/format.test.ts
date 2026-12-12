import { describe, expect, it } from "vitest";
import { fmtWeekNumber, fmtWeekTooltip } from "../src/web/format";

describe("fmtWeekNumber", () => {
  it.each([
    [1, "W01"],
    [50, "W50"],
    [53, "W53"],
  ])("formats week %i as %s", (week, expected) => {
    expect(fmtWeekNumber(week)).toBe(expected);
  });
});

describe("fmtWeekTooltip", () => {
  it.each([
    [1, "ISO week 1"],
    [50, "ISO week 50"],
    [53, "ISO week 53"],
  ])("explains week %i as %s", (week, expected) => {
    expect(fmtWeekTooltip(week)).toBe(expected);
  });
});
