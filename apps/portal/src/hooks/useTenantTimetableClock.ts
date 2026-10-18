import { useTenantConfig } from "@/hooks/useTenantConfig";

const WEEKDAY_NUMBER: Record<string, number> = {
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
  Sunday: 7,
};

export interface TenantTimetableClock {
  weekday: number;
  minuteOfDay: number;
  dateLabel: string;
}

/** Resolve the school weekday and wall-clock minute in its configured zone. */
export function tenantTimetableClock(
  timezone: string,
  instant: Date = new Date(),
): TenantTimetableClock {
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
  } catch {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
  }
  const parts = Object.fromEntries(
    formatter.formatToParts(instant).map((part) => [part.type, part.value]),
  );
  const weekday = WEEKDAY_NUMBER[parts.weekday];
  if (!weekday) throw new Error("Tenant clock did not resolve a weekday");
  return {
    weekday,
    minuteOfDay: Number(parts.hour) * 60 + Number(parts.minute),
    dateLabel: `${parts.weekday}, ${parts.month} ${parts.day}, ${parts.year}`,
  };
}

export function useTenantTimetableClock(): TenantTimetableClock {
  const { locale } = useTenantConfig();
  return tenantTimetableClock(locale.timezone);
}
