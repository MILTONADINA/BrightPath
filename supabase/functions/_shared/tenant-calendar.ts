/** Return an instant's calendar day in an authoritative IANA timezone. */
export function calendarDayInTimeZone(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  const day = `${part("year")}-${part("month")}-${part("day")}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    throw new Error(`Unable to resolve calendar day for timezone ${timeZone}`);
  }
  return day;
}

/** Shift a YYYY-MM-DD value as a calendar date, independent of host timezone. */
export function shiftCalendarDay(day: string, offsetDays: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isInteger(offsetDays)) {
    throw new Error("Invalid calendar-day arithmetic input");
  }
  const [year, month, date] = day.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, date));
  if (parsed.toISOString().slice(0, 10) !== day) {
    throw new Error("Invalid calendar day");
  }
  parsed.setUTCDate(parsed.getUTCDate() + offsetDays);
  return parsed.toISOString().slice(0, 10);
}
