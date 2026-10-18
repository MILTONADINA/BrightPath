import { dbDateLabel, localDateLabel } from '@/lib/db-calendar-date';

/**
 * True when a due date falls before the borrowing date, compared at DAY
 * granularity so a same-day issue is valid regardless of clock time.
 *
 * INV-TIME-001: `library_borrowings.borrowed_date` and `due_date` are @db.Date.
 * The borrowing day must therefore be the already-resolved TENANT label; a
 * default `new Date()` silently substituted the viewer's calendar day.
 *
 * Own module because a component file may only export components
 * (react-refresh/only-export-components); it was exported from the dialog purely
 * so tests could reach it.
 */
export function isDueDateBeforeBorrowingDate(
  dueDate: Date,
  borrowingDay: string,
): boolean {
  const dueDay = localDateLabel(dueDate);
  const borrowedDay = dbDateLabel(borrowingDay);
  return dueDay !== null && borrowedDay !== null && dueDay < borrowedDay;
}
