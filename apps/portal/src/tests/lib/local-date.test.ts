import { describe, expect, it } from "vitest";
import { formatLocalDate, localMonthDateRange } from "@/lib/local-date";

describe("local date-only formatting", () => {
  it("preserves the Nairobi calendar day before 03:00 instead of using the prior UTC day", () => {
    const localMidnight = new Date("2026-08-10T00:30:00+03:00");
    expect(localMidnight.toISOString().slice(0, 10)).toBe("2026-08-09");
    expect(formatLocalDate(localMidnight)).toBe("2026-08-10");
  });

  it("computes complete local month bounds including leap day", () => {
    expect(localMonthDateRange(new Date(2028, 1, 15, 0, 30))).toEqual({
      start: "2028-02-01",
      end: "2028-02-29",
    });
  });
});
