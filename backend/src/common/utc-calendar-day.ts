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
