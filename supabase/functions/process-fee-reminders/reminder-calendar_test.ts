import {
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  calendarDayInTimeZone,
  resolveRuleDueDate,
  shiftCalendarDay,
} from "./reminder-calendar.ts";

Deno.test("REGRESSION: reminder day follows each tenant across UTC midnight", () => {
  const instant = new Date("2026-08-21T22:30:00.000Z");
  assertEquals(calendarDayInTimeZone(instant, "Africa/Nairobi"), "2026-08-22");
  assertEquals(
    calendarDayInTimeZone(instant, "Atlantic/Cape_Verde"),
    "2026-08-21",
  );
});

Deno.test("due windows use calendar arithmetic across month/year boundaries", () => {
  assertEquals(shiftCalendarDay("2026-12-31", 1), "2027-01-01");
  assertEquals(
    resolveRuleDueDate({ days_before_due: 3 }, "2026-06-15"),
    "2026-06-18",
  );
  assertEquals(
    resolveRuleDueDate({ days_after_due: 7 }, "2026-06-15"),
    "2026-06-08",
  );
  assertEquals(resolveRuleDueDate({}, "2026-06-15"), null);
  assertThrows(() => shiftCalendarDay("2026-02-30", 1));
});
