/**
 * Today's date as a local-calendar `YYYY-MM-DD` string.
 *
 * Deliberately NOT `toISOString().slice(0, 10)`: that converts to UTC first, so
 * for any tenant east of UTC an evening entry is stamped with the previous day.
 * Lives in its own module because a component file may only export components
 * (react-refresh/only-export-components) — it was exported from the dialog purely
 * so tests could reach it.
 */
export function localCalendarDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
