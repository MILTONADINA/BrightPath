/**
 * F0914 — calendar-day normalisation for `@db.Date` columns.
 *
 * Every lab date field (`lab_maintenance.scheduled_date`,
 * `lab_equipment.purchase_date / warranty_expiry / last_maintenance /
 * next_maintenance_due`, `lab_chemicals.expiry_date`) is `DateTime @db.Date` —
 * a CALENDAR DAY, which Prisma serialises as UTC midnight.
 *
 * The controllers spread the validated DTO straight into Prisma
 * (`{ ...data, tenant_id }`), and `@IsDateString()` happily accepts the
 * date-only `YYYY-MM-DD` that a `<input type="date">` submits — but Prisma's
 * DateTime input requires a FULL ISO-8601 value. Verified against the real
 * client (prisma 7.9, pg adapter, no DB contact needed):
 *
 *   scheduled_date: "2026-08-15"
 *     -> PrismaClientValidationError: Invalid `prisma.lab_maintenance.create()`
 *   scheduled_date: "2026-08-15T00:00:00.000Z"
 *     -> passes client validation and reaches the database
 *
 * So the whole "schedule maintenance" flow 400s with nothing written. This
 * normalises the accepted date strings to UTC-midnight ISO instants BEFORE
 * validation runs, without widening what is accepted:
 *
 *   - a value that is not one of the two ISO shapes is returned untouched, so
 *     `@IsDateString()` still rejects it exactly as before;
 *   - a syntactically valid but impossible day (2026-02-31, which JS silently
 *     rolls forward to 2026-03-03) is also returned untouched rather than
 *     being shifted to a different calendar day behind the caller's back;
 *   - a zoned instant is reduced to its UTC calendar day, and an unzoned one is
 *     read AS UTC, so the stored day never depends on the server's timezone.
 */

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:?\d{2})?$/;
const HAS_ZONE = /(Z|[+-]\d{2}:?\d{2})$/;

/** UTC midnight of `day`, as the full ISO-8601 string Prisma requires. */
const utcMidnight = (day: string): string => `${day}T00:00:00.000Z`;

/**
 * Normalise a calendar-date input to UTC midnight ISO-8601.
 * Anything unrecognised is passed through unchanged for class-validator to
 * reject (including `undefined`, so `@IsOptional()` keeps working).
 */
export function toCalendarDayIso(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const raw = value.trim();

  if (DATE_ONLY.test(raw)) {
    const parsed = new Date(utcMidnight(raw));
    if (Number.isNaN(parsed.getTime())) return value;
    // Reject a rollover (2026-02-31 -> 2026-03-03) instead of storing a
    // different day than the caller typed.
    return parsed.toISOString().slice(0, 10) === raw ? utcMidnight(raw) : value;
  }

  if (!DATE_TIME.test(raw)) return value;
  const instant = new Date(HAS_ZONE.test(raw) ? raw : `${raw}Z`);
  if (Number.isNaN(instant.getTime())) return value;
  return utcMidnight(instant.toISOString().slice(0, 10));
}
