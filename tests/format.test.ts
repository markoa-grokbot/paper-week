import { describe, expect, it } from "vitest";
import { fmtWeekNumber } from "../src/web/format";

describe("fmtWeekNumber", () => {
  it.each([
    [1, "W01"],
    [50, "W50"],
    [53, "W53"],
  ])("formats week %i as %s", (week, expected) => {
    expect(fmtWeekNumber(week)).toBe(expected);
  });
});
