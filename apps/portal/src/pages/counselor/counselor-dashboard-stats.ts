import type {
  SchoolCounselingSession,
  WelfareRecord,
} from '@/lib/api/counseling';

/**
 * The four Counselor Dashboard tiles.
 *
 * They were a literal `{ totalSessions: 0, activeStudents: 0,
 * upcomingSessions: 0, welfareReports: 0 }` written into the component — four
 * zeros presented as measurements, on a page whose data has been available
 * from GET /counseling/sessions and GET /counseling/welfare-records all along.
 * A counselor with a full caseload read "0 sessions this month".
 */

export interface CounselorStats {
  totalSessions: number;
  activeStudents: number;
  upcomingSessions: number;
  welfareReports: number;
}

/**
 * The wire field is `date` (GET /counseling/sessions -> SchoolCounselingSession),
 * NOT `session_date` — that name belongs to a different, unused type in the
 * same module. Compare on the viewer's local calendar.
 */
function sameMonth(iso: string | undefined, now: Date): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}

function withinNextDays(iso: string | undefined, now: Date, days: number): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const ms = d.getTime() - now.getTime();
  return ms >= 0 && ms <= days * 24 * 60 * 60 * 1000;
}

export function counselorStats(
  sessions: readonly SchoolCounselingSession[],
  welfare: readonly WelfareRecord[],
  now: Date,
): CounselorStats {
  const thisMonth = sessions.filter((s) => sameMonth(s.date, now));
  // "In counseling" = a student with an OPEN session, not every student ever
  // seen; a cancelled or no-show session is not a caseload.
  const open = sessions.filter((s) => s.status === 'scheduled');
  return {
    totalSessions: thisMonth.length,
    activeStudents: new Set(open.map((s) => s.student_id)).size,
    upcomingSessions: sessions.filter(
      (s) => s.status === 'scheduled' && withinNextDays(s.date, now, 7),
    ).length,
    // `reported_at` is the wire field; there is no `created_at` on this row.
    welfareReports: welfare.filter((w) => sameMonth(w.reported_at, now)).length,
  };
}

/** Most recent sessions first, for the Recent Sessions card. */
export function recentSessions(
  sessions: readonly SchoolCounselingSession[],
  limit = 5,
): SchoolCounselingSession[] {
  return [...sessions]
    .filter((s) => !!s.date)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, limit);
}
