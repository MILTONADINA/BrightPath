import {
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { formatCalendarDay } from "./tenant-calendar.ts";

Deno.test("database calendar days render independently of the host timezone", () => {
  assertEquals(formatCalendarDay("2026-08-22"), "8/22/2026");
  assertEquals(formatCalendarDay("2026-08-22T00:00:00.000Z"), "8/22/2026");
  assertThrows(() => formatCalendarDay("2026-02-30"));
});
