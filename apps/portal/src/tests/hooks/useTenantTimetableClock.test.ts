import { describe, expect, it } from "vitest";
import { tenantTimetableClock } from "@/hooks/useTenantTimetableClock";

describe("tenantTimetableClock", () => {
  it("uses the tenant zone for weekday and minute instead of the device zone", () => {
    const instant = new Date("2026-08-23T22:30:00.000Z");

    expect(tenantTimetableClock("Africa/Nairobi", instant)).toEqual({
      weekday: 1,
      minuteOfDay: 90,
      dateLabel: "Monday, August 24, 2026",
    });
    expect(tenantTimetableClock("America/New_York", instant)).toEqual({
      weekday: 7,
      minuteOfDay: 1110,
      dateLabel: "Sunday, August 23, 2026",
    });
  });

  it("falls back deterministically to UTC for an invalid configured zone", () => {
    expect(
      tenantTimetableClock("Not/A_Zone", new Date("2026-08-23T22:30:00.000Z")),
    ).toEqual({
      weekday: 7,
      minuteOfDay: 1350,
      dateLabel: "Sunday, August 23, 2026",
    });
  });
});
