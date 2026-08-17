/**
 * True when a due date falls before the borrowing date, compared at DAY
 * granularity so a same-day issue is valid regardless of clock time.
 *
 * Own module because a component file may only export components
 * (react-refresh/only-export-components); it was exported from the dialog purely
 * so tests could reach it.
 */
export function isDueDateBeforeBorrowingDate(
  dueDate: Date,
  borrowingDate = new Date(),
): boolean {
  const due = new Date(dueDate);
  const borrowed = new Date(borrowingDate);
  due.setHours(0, 0, 0, 0);
  borrowed.setHours(0, 0, 0, 0);
  return due < borrowed;
}
