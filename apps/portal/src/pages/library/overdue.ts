/**
 * A loan is overdue once the DUE DAY has passed — a calendar comparison, not an
 * instant one.
 *
 * `library_borrowings.due_date` is `@db.Date`, so it arrives as
 * "2026-08-21T00:00:00.000Z". Comparing that to `new Date()` made a loan due
 * TODAY read as overdue from 00:00 UTC onwards — 03:00 local in Nairobi — so
 * for essentially the whole due day the dashboard showed a red "Overdue: 1"
 * while the server-filtered /library/overdue list was empty. The two surfaces
 * contradicted each other on the same loan.
 *
 * The day arithmetic itself is NOT library-specific — invoices.due_date has the
 * identical `@db.Date` shape and the identical bug — so it now lives in
 * `@/lib/date/tenant-day`. This module keeps only the loan-shaped rule on top
 * of it (a RETURNED loan is never overdue, whatever its due date says) and
 * re-exports `tenantToday` so existing library callers keep one import.
 */

import { isPastDueDay, tenantToday } from '@/lib/date/tenant-day';

export { tenantToday };

export function isOverdue(
  borrowing: { due_date?: string | null; returned_date?: string | null },
  today: string,
): boolean {
  if (borrowing.returned_date) return false;
  // Strictly BEFORE today: a loan due today is not yet overdue.
  return isPastDueDay(borrowing.due_date, today);
}

export function overdueLoans<
  T extends { due_date?: string | null; returned_date?: string | null },
>(borrowings: readonly T[], today: string): T[] {
  return borrowings.filter((b) => isOverdue(b, today));
}
