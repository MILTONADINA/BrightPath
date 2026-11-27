/**
 * Calendar day in the platform reference-data timezone (UTC).
 *
 * Tenant-owned dates must use the tenant-timezone helpers instead. Global
 * currency reference rates have no tenant, so UTC is their explicit and
 * stable authority rather than an accidental server/device timezone.
 */
export function utcCalendarDay(at: Date = new Date()): string {
  return at.toISOString().slice(0, 10);
}

/**
 * Parse a strict UTC calendar day for tables whose authority is `@db.Date`.
 * JavaScript's `new Date('2026-02-31')` normalizes to March instead of
 * rejecting the authored day, which can silently select or overwrite the
 * wrong reference rate. Keep this parser next to the UTC-day authority so all
 * global date-only writers share the same check.
 */
export function utcCalendarDate(value: string, label = 'date'): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new RangeError(`${label} must be a valid YYYY-MM-DD date`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(0);
  // setUTCFullYear, not Date.UTC: Date.UTC maps years 0-99 to 1900-1999.
  parsed.setUTCFullYear(year, month - 1, day);
  if (
    year < 1 ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new RangeError(`${label} must be a valid YYYY-MM-DD date`);
  }
  return parsed;
}
