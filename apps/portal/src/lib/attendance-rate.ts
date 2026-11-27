/**
 * The attendance rate, defined ONCE, matching the backend.
 *
 * The parent and student attendance pages each carried their own
 * `((present + late) / total)`, while the authoritative definition —
 * `AttendanceStatsService.getStudentStats` — is `present / total`. Every other
 * surface renders the backend's number verbatim (ParentHome's own stat card,
 * the Flutter home cards, AttendanceStatsCard, AttendanceReportsTab), so the
 * SAME child's attendance read one percentage on the parent dashboard and a
 * higher one on the child-attendance page a click away.
 *
 * If counting `late` as attended is ever the wanted policy, change it in
 * backend/src/attendance/attendance-stats.service.ts so every surface moves
 * together — not here.
 */
export function attendanceRate(present: number, total: number): number {
  if (!Number.isFinite(present) || !Number.isFinite(total) || total <= 0) {
    return 0;
  }
  return Math.round((present / total) * 100);
}
