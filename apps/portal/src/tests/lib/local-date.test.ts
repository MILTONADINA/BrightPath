import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { formatLocalDate, localMonthDateRange } from "@/lib/local-date";

// Both cases describe what a user in Nairobi (UTC+3) must see, so the process
// timezone has to be PINNED. `formatLocalDate` reads the host's calendar parts
// by design — "local" is the device's zone, not a hard-coded African one — so
// without this pin the expectations only held on a machine that happened to sit
// at UTC+03: the same assertions read as a failure from America/Chicago and as
// a vacuous pass from a UTC runner (where local midnight and UTC midnight
// coincide for the month-bounds case). Node re-reads process.env.TZ on the next
// Date call, and vitest's forks pool gives this file its own process, so the
// override cannot leak into another suite; it is restored regardless.
const ORIGINAL_TZ = process.env.TZ;

beforeAll(() => {
  process.env.TZ = "Africa/Nairobi";
});

afterAll(() => {
  if (ORIGINAL_TZ === undefined) {
    delete process.env.TZ;
  } else {
    process.env.TZ = ORIGINAL_TZ;
  }
});

describe("local date-only formatting", () => {
  it("preserves the Nairobi calendar day before 03:00 instead of using the prior UTC day", () => {
    const localMidnight = new Date("2026-08-10T00:30:00+03:00");
    expect(localMidnight.toISOString().slice(0, 10)).toBe("2026-08-09");
    expect(formatLocalDate(localMidnight)).toBe("2026-08-10");
  });

  it("computes complete local month bounds including leap day", () => {
    // Under the pinned +03:00 zone these bounds also fail closed against a
    // toISOString() implementation: local 2028-02-01T00:00 is 2028-01-31T21:00Z.
    expect(localMonthDateRange(new Date(2028, 1, 15, 0, 30))).toEqual({
      start: "2028-02-01",
      end: "2028-02-29",
    });
  });
});
