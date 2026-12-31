/** Feature 30 addendum: a window of at most 366 days, never past the administrator's own appointment. */
export const MAX_WINDOW_DAYS = 365;

export const isoDay = (date: Date) => date.toISOString().slice(0, 10);

export function latestEndDay(now: Date, appointmentEnd: string | null): string {
  const year = isoDay(new Date(now.getTime() + MAX_WINDOW_DAYS * 86_400_000));
  if (!appointmentEnd) return year;
  const end = isoDay(new Date(appointmentEnd));
  return end < year ? end : year;
}

const dayEnd = (day: string) => new Date(`${day}T23:59:59Z`);

/** What the form says is the latest allowed end; names the hour when the appointment ends before that day does. */
export function latestEndNote(now: Date, appointmentEnd: string | null): string {
  const day = latestEndDay(now, appointmentEnd);
  const end = appointmentEnd ? new Date(appointmentEnd) : null;
  return end && end < dayEnd(day)
    ? `At the latest ${day} ${end.toISOString().slice(11, 16)} UTC, when your appointment ends`
    : `At the latest ${day}`;
}

/**
 * The chosen days become zoned instants; a start of today means "now". The end
 * never passes the exact instant the administrator's own appointment ends.
 */
export function windowInstants(from: string, until: string, now: Date, appointmentEnd: string | null) {
  const chosen = dayEnd(until);
  const own = appointmentEnd ? new Date(appointmentEnd) : null;
  const effective_to = (own && own < chosen ? own : chosen).toISOString();
  return from && from > isoDay(now)
    ? { effective_from: new Date(`${from}T00:00:00Z`).toISOString(), effective_to }
    : { effective_to };
}
