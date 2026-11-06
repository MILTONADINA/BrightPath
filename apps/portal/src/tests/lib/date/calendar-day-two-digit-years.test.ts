import { describe, expect, it } from "vitest";
import { calendarDayDistance, shiftCalendarDay } from "@/lib/date/tenant-day";
import { isWireCalendarDate } from "@/lib/api/financial/wire-response-validation";
import { parseCalendarDate } from "@/lib/calendar-date-compare";

/**
 * Date.UTC(y, m, d) and new Date(y, m, d) map years 0-99 to 1900-1999. These
 * calendar parsers must keep the authored year, matching the backend
 * IsCalendarDate validator.
 */
describe("calendar-day parsers keep years 0001-0099", () => {
  it("parseCalendarDate keeps a valid year-0050 local day and rejects impossible ones", () => {
    const local = parseCalendarDate("0050-12-31");
    expect(local?.getFullYear()).toBe(50);
    expect(local?.getMonth()).toBe(11);
    expect(local?.getDate()).toBe(31);
    expect(parseCalendarDate("0050-02-30")).toBeNull();
  });

  it("shiftCalendarDay moves across a year-0050 month end without a 1900 shift", () => {
    expect(shiftCalendarDay("0050-12-31", 1)).toBe("0051-01-01");
    expect(shiftCalendarDay("0050-03-01", -1)).toBe("0050-02-28");
  });

  it("shiftCalendarDay rejects an impossible year-0050 day", () => {
    expect(() => shiftCalendarDay("0050-02-30", 0)).toThrow("Invalid calendar day");
  });

  it("calendarDayDistance counts whole days inside years 0001-0099", () => {
    expect(calendarDayDistance("0050-01-01", "0050-01-11")).toBe(10);
    expect(calendarDayDistance("0099-12-31", "0100-01-01")).toBe(1);
  });

  it("isWireCalendarDate accepts valid years 0001-0099 and rejects impossible days", () => {
    expect(isWireCalendarDate("0001-01-01")).toBe(true);
    expect(isWireCalendarDate("0050-12-31")).toBe(true);
    expect(isWireCalendarDate("0099-02-28")).toBe(true);
    expect(isWireCalendarDate("0100-01-01")).toBe(true);
    expect(isWireCalendarDate("0050-02-30")).toBe(false);
  });
});
