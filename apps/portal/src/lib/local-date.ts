const padCalendarPart = (value: number) => String(value).padStart(2, "0");

/** Format a date-only API value from local calendar parts, without UTC conversion. */
export function formatLocalDate(date = new Date()): string {
  return [
    date.getFullYear(),
    padCalendarPart(date.getMonth() + 1),
    padCalendarPart(date.getDate()),
  ].join("-");
}

export function localMonthDateRange(date = new Date()): { start: string; end: string } {
  const year = date.getFullYear();
  const month = date.getMonth();
  return {
    start: formatLocalDate(new Date(year, month, 1)),
    end: formatLocalDate(new Date(year, month + 1, 0)),
  };
}
