import { format } from "date-fns";

const EM_DASH = "—";
const BARE_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Formats a Prisma `@db.Date` value without applying the browser's timezone.
 *
 * WHY: a `@db.Date` column (invoices.due_date, payments.payment_date) is a
 * calendar date with no instant attached, but Prisma serialises it as the
 * UTC-midnight ISO instant `"2025-02-15T00:00:00.000Z"`. `new Date(value)`
 * also parses the bare `"2025-02-15"` form as UTC midnight, so every viewer
 * west of UTC — Cape Verde (UTC-1) inside our own market, and the whole of the
 * Americas — rendered the PREVIOUS calendar day. Reading the UTC components
 * back out keeps the date the school actually recorded.
 *
 * Genuine instants (`@db.Timestamptz`, e.g. created_at) must NOT go through
 * here: those are moments in time and belong in the viewer's local zone.
 */
export function formatCalendarDate(
  value?: string | null,
  pattern = "MMM d, yyyy",
): string {
  if (!value) return EM_DASH;

  const bare = BARE_DATE.exec(value);
  if (bare) {
    const [, year, month, day] = bare;
    return format(new Date(Number(year), Number(month) - 1, Number(day)), pattern);
  }

  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) return EM_DASH;
  return format(
    new Date(
      instant.getUTCFullYear(),
      instant.getUTCMonth(),
      instant.getUTCDate(),
    ),
    pattern,
  );
}
