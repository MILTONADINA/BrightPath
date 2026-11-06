import { afterEach, describe, expect, it } from "vitest";
import {
  dbDateLabel,
  dbDateToLocalDate,
  formatDbDate,
  localDateLabel,
} from "@/lib/db-calendar-date";

const originalTimezone = process.env.TZ;

afterEach(() => {
  process.env.TZ = originalTimezone;
});

describe("db-calendar-date", () => {
  it("keeps a Prisma UTC-midnight @db.Date on the same day west of UTC", () => {
    process.env.TZ = "Atlantic/Cape_Verde";

    const local = dbDateToLocalDate("2026-03-10T00:00:00.000Z");

    expect(local).not.toBeNull();
    expect(local?.getFullYear()).toBe(2026);
    expect(local?.getMonth()).toBe(2);
    expect(local?.getDate()).toBe(10);
    expect(formatDbDate("2026-03-10T00:00:00.000Z", "yyyy-MM-dd")).toBe(
      "2026-03-10",
    );
  });

  it("preserves the calendar label for transport without ISO conversion", () => {
    process.env.TZ = "Pacific/Kiritimati";

    expect(dbDateLabel("2026-12-31T00:00:00.000Z")).toBe("2026-12-31");
    expect(dbDateLabel(new Date("2026-12-31T00:00:00.000Z"))).toBe("2026-12-31");
    expect(localDateLabel(new Date(2026, 11, 31))).toBe("2026-12-31");
  });

  it("keeps valid calendar days in years 0001-0099 (Date.UTC maps 0-99 to 1900-1999)", () => {
    expect(dbDateLabel("0001-01-01")).toBe("0001-01-01");
    expect(dbDateLabel("0050-12-31")).toBe("0050-12-31");
    expect(dbDateLabel("0099-02-28")).toBe("0099-02-28");
    expect(dbDateLabel("0100-01-01")).toBe("0100-01-01");
    expect(dbDateLabel("0050-02-30")).toBeNull();
    expect(dbDateLabel("0000-01-01")).toBeNull();
    expect(dbDateLabel("0050-12-31T00:00:00.000Z")).toBe("0050-12-31");
  });

  it("rebuilds a local date for years 0001-0099 without the two-digit-year mapping", () => {
    const local = dbDateToLocalDate("0050-12-31");
    expect(local?.getFullYear()).toBe(50);
    expect(local?.getMonth()).toBe(11);
    expect(local?.getDate()).toBe(31);
  });

  it("rejects impossible and instant-shaped values instead of guessing", () => {
    expect(dbDateLabel("2026-02-30")).toBeNull();
    expect(dbDateToLocalDate("2026-03-10T09:15:00.000Z")).toBeNull();
    expect(dbDateLabel(new Date("2026-03-10T09:15:00.000Z"))).toBeNull();
    expect(formatDbDate("not-a-date", "yyyy-MM-dd", "missing")).toBe("missing");
  });
});
