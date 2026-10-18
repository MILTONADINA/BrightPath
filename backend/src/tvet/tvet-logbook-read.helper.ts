import { PayloadTooLargeException } from '@nestjs/common';

/**
 * INV-TRUTH-004 — a capped read MUST NOT be presented as a complete dataset.
 *
 * `findLogbookEntries` used to answer with `take: 100` ordered `entry_date`
 * DESC. Its only consumer (portal AttachmentLogbooks.tsx) treats the array as
 * the WHOLE logbook and derives four figures from it:
 *   - `totalHours` — `entries.reduce((sum, e) => sum + e.hours_worked, 0)`, the
 *     evidence of an industrial-attachment competency;
 *   - `Total Entries` — `entries.length`;
 *   - the approval ratio — `approvedCount / entries.length`, numerator AND
 *     denominator off the same truncated page.
 * A year-long attachment logs ~250 daily entries, so the newest-first cap
 * silently dropped the earliest weeks from every one of them: hours understated
 * by ~60%, entries reported as exactly 100, ratio computed against the wrong
 * denominator. Nothing in the payload said the list was partial.
 *
 * The logbook of ONE attachment is a naturally bounded set (an attachment runs
 * months, not decades), so the fix is to return all of it — with an explicit
 * ceiling that fails CLOSED (413) rather than truncating in silence
 * (INV-TRUTH-006: a replacement for a cap must aggregate in the database or
 * carry a ceiling the caller cannot exceed, and exceeding it must be an error).
 * The read is per-attachment and tenant-scoped, so no caller can widen it.
 */

/** Hard ceiling on one attachment's logbook. ~5.5 years of daily entries. */
export const LOGBOOK_ENTRIES_MAX = 2000;

/**
 * Return the rows only if the read was COMPLETE.
 *
 * Callers select `take: LOGBOOK_ENTRIES_MAX + 1`, so a full extra row is the
 * proof that more exist beyond the ceiling.
 */
export function assertCompleteLogbook<T>(rows: T[]): T[] {
  if (rows.length > LOGBOOK_ENTRIES_MAX) {
    throw new PayloadTooLargeException(
      `This attachment has more than ${LOGBOOK_ENTRIES_MAX} logbook entries; ` +
        'the totals derived from them cannot be returned in one response',
    );
  }
  return rows;
}
