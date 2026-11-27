/**
 * `attendance_records.date` is `@db.Date` and matched by exact equality. Pin a
 * date-only string to UTC midnight so it matches the column; a server-local
 * Date with a time part would equal ZERO rows in the date filter.
 */
export function dateOnlyAtUtcMidnight(
  date: string | undefined,
): Date | undefined {
  return date ? new Date(`${date.slice(0, 10)}T00:00:00Z`) : undefined;
}
