/**
 * The sessions list is keyset-paged by id; calendar views sort by date. The
 * sort is stable, so sessions on one date keep the server's id order.
 */
export function sortSessionsByDate<T extends { session_date: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => a.session_date.localeCompare(b.session_date));
}
