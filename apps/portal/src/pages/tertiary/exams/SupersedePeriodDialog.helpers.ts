function zoneOffsetMinutes(utc: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(utc);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - utc.getTime()) / 60_000);
}

/** Convert a school-local "YYYY-MM-DDTHH:mm" wall time into an ISO instant. */
export function schoolLocalToInstant(local: string, timeZone: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!match) return null;
  const [, y, mo, d, h, mi] = match.map(Number);
  const naive = Date.UTC(y, mo - 1, d, h, mi);
  try {
    let offset = zoneOffsetMinutes(new Date(naive), timeZone);
    offset = zoneOffsetMinutes(new Date(naive - offset * 60_000), timeZone);
    return new Date(naive - offset * 60_000).toISOString();
  } catch {
    return null;
  }
}

/** Inverse: an ISO instant as a school-local "YYYY-MM-DDTHH:mm" value. */
export function instantToSchoolLocal(instant: string | null, timeZone: string): string {
  if (!instant) return "";
  const date = new Date(instant);
  if (Number.isNaN(date.getTime())) return "";
  try {
    const shifted = new Date(date.getTime() + zoneOffsetMinutes(date, timeZone) * 60_000);
    return shifted.toISOString().slice(0, 16);
  } catch {
    return "";
  }
}
