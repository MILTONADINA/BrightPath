/** Feature 30 addendum: a window of at most 366 days, never past the administrator's own appointment. */
export const MAX_WINDOW_DAYS = 365;

export const isoDay = (date: Date) => date.toISOString().slice(0, 10);

export function latestEndDay(now: Date, appointmentEnd: string | null): string {
  const year = isoDay(new Date(now.getTime() + MAX_WINDOW_DAYS * 86_400_000));
  if (!appointmentEnd) return year;
  const end = appointmentEnd.slice(0, 10);
  return end < year ? end : year;
}

/** The chosen days become zoned instants; a start of today means "now". */
export function windowInstants(from: string, until: string, now: Date) {
  const effective_to = new Date(`${until}T23:59:59Z`).toISOString();
  return from && from > isoDay(now)
    ? { effective_from: new Date(`${from}T00:00:00Z`).toISOString(), effective_to }
    : { effective_to };
}
