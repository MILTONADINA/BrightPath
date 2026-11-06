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

/**
 * setUTCFullYear keeps year 0, but Postgres has no year 0 and the backend
 * IsCalendarDate validator rejects it. Every calendar-day parser the sweep
 * touched must reject 0000-xx-xx explicitly.
 */
describe("calendar-day parsers reject year 0000", () => {
  it.each(["0000-01-01", "0000-12-31"])("isWireCalendarDate rejects %s", (value) => {
    expect(isWireCalendarDate(value)).toBe(false);
  });

  it.each(["0000-01-01", "0000-12-31"])("parseCalendarDate rejects %s", (value) => {
    expect(parseCalendarDate(value)).toBeNull();
  });

  it.each(["0000-01-01", "0000-12-31"])("shiftCalendarDay rejects %s", (value) => {
    expect(() => shiftCalendarDay(value, 0)).toThrow("Invalid calendar day");
  });

  it.each(["0000-01-01", "0000-12-31"])("calendarDayDistance treats %s as no date", (value) => {
    expect(calendarDayDistance(value, "2026-01-01")).toBe(0);
    expect(calendarDayDistance("2026-01-01", value)).toBe(0);
  });

  it("accepts 0001-01-01 and a normal 2026 date in every parser", () => {
    expect(isWireCalendarDate("0001-01-01")).toBe(true);
    expect(isWireCalendarDate("2026-06-15")).toBe(true);
    expect(parseCalendarDate("0001-01-01")?.getFullYear()).toBe(1);
    expect(parseCalendarDate("2026-06-15")?.getDate()).toBe(15);
    expect(shiftCalendarDay("0001-01-01", 0)).toBe("0001-01-01");
    expect(shiftCalendarDay("2026-06-15", 1)).toBe("2026-06-16");
    expect(calendarDayDistance("0001-01-01", "0001-01-03")).toBe(2);
    expect(calendarDayDistance("2026-06-15", "2026-06-16")).toBe(1);
  });
});
