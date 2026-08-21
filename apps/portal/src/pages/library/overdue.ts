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
 */

/** `YYYY-MM-DD` in the tenant's own zone. */
export function tenantToday(timezone?: string): string {
  try {
    // en-CA formats as YYYY-MM-DD, which sorts and compares lexically.
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || undefined,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    // An unknown zone must not take the page down; fall back to UTC.
    return new Date().toISOString().slice(0, 10);
  }
}

export function isOverdue(
  borrowing: { due_date?: string | null; returned_date?: string | null },
  today: string,
): boolean {
  if (borrowing.returned_date) return false;
  const due = borrowing.due_date;
  if (typeof due !== 'string' || due.length < 10) return false;
  // Strictly BEFORE today: a loan due today is not yet overdue.
  return due.slice(0, 10) < today;
}

export function overdueLoans<
  T extends { due_date?: string | null; returned_date?: string | null },
>(borrowings: readonly T[], today: string): T[] {
  return borrowings.filter((b) => isOverdue(b, today));
}
