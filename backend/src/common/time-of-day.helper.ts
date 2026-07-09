/**
 * Coerce a caller-supplied 'HH:mm' / 'HH:mm:ss' time string into a Date for a
 * Postgres TIME (`@db.Time`) column. A bare time string is not a valid Prisma
 * DateTime and errors on write; a TIME column ignores the date part, so a fixed
 * 1970-01-01 base is used. Returns undefined for null/empty/non-string/malformed
 * input (the column is then left unset). Shared by attendance / clinic-visits /
 * transport-route writers.
 */
export function toTimeOfDay(v: unknown): Date | undefined {
  if (v == null) return undefined;
  if (v instanceof Date) return v;
  if (typeof v !== 'string' || v.length === 0) return undefined;
  const full = /^\d{2}:\d{2}$/.test(v) ? `${v}:00` : v;
  const d = new Date(`1970-01-01T${full}Z`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}
