/**
 * Pure helpers for predictive analytics: grade-trend bucketing and
 * attendance-pattern derivation. Kept side-effect free so every branch is
 * unit-testable without Prisma.
 */

export interface GradeTrendSubject {
  subject: string;
  average: number;
  trend: 'up' | 'down' | 'stable';
}

export interface GradeTrend {
  period: string;
  average_grade: number;
  grade_change: number;
  subjects: GradeTrendSubject[];
}

export interface AttendancePattern {
  student_id: string;
  pattern_type: 'regular' | 'irregular' | 'concerning';
  avg_attendance_rate: number;
  frequent_absence_days: string[];
  consecutive_absences: number;
}

/** Normalized grade point for trend bucketing. */
export interface GradePoint {
  pct: number;
  month: string;
  subject: string;
}

/** Normalized attendance row (date = YYYY-MM-DD, status lower-cased). */
export interface AttendancePoint {
  date: string;
  status: string;
}

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const round1 = (n: number): number => Math.round(n * 10) / 10;
const mean = (xs: number[]): number =>
  xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0;

/**
 * Build per-period (calendar-month) grade trends. Returns the most recent
 * `periods` buckets ascending, each with an overall average, the delta from the
 * immediately preceding bucket, and per-subject averages + direction.
 */
export function buildGradeTrends(
  points: GradePoint[],
  periods: number,
): GradeTrend[] {
  if (!points.length) return [];
  const byMonth = new Map<string, GradePoint[]>();
  for (const p of points) {
    const arr = byMonth.get(p.month) ?? [];
    arr.push(p);
    byMonth.set(p.month, arr);
  }
  const months = [...byMonth.keys()].sort();
  const subjectAvg = (month: string, subject: string): number | null => {
    const rows = (byMonth.get(month) ?? []).filter(
      (p) => p.subject === subject,
    );
    return rows.length ? mean(rows.map((p) => p.pct)) : null;
  };
  const overall = months.map((m) => mean(byMonth.get(m)!.map((p) => p.pct)));
  const full: GradeTrend[] = months.map((month, i) => {
    const subjects = [
      ...new Set(byMonth.get(month)!.map((p) => p.subject)),
    ].map((subject) => {
      const cur = subjectAvg(month, subject) ?? 0;
      const prev = i > 0 ? subjectAvg(months[i - 1], subject) : null;
      let trend: 'up' | 'down' | 'stable' = 'stable';
      if (prev != null) {
        if (cur > prev + 2) trend = 'up';
        else if (cur < prev - 2) trend = 'down';
      }
      return { subject, average: round1(cur), trend };
    });
    return {
      period: month,
      average_grade: round1(overall[i]),
      grade_change: round1(i > 0 ? overall[i] - overall[i - 1] : 0),
      subjects,
    };
  });
  return full.slice(-Math.max(1, periods));
}

/**
 * Derive an attendance pattern from date-ordered rows. `attended` = any status
 * other than "absent"; consecutive_absences is the longest run of absent rows.
 */
export function buildAttendancePattern(
  studentId: string,
  points: AttendancePoint[],
): AttendancePattern {
  const empty: AttendancePattern = {
    student_id: studentId,
    pattern_type: 'regular',
    avg_attendance_rate: 0,
    frequent_absence_days: [],
    consecutive_absences: 0,
  };
  if (!points.length) return empty;
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  let attended = 0;
  let run = 0;
  let maxRun = 0;
  const dayCounts = new Map<string, number>();
  for (const p of sorted) {
    if (p.status === 'absent') {
      run += 1;
      maxRun = Math.max(maxRun, run);
      const day = WEEKDAYS[new Date(`${p.date}T00:00:00Z`).getUTCDay()];
      dayCounts.set(day, (dayCounts.get(day) ?? 0) + 1);
    } else {
      run = 0;
      attended += 1;
    }
  }
  const rate = round1((attended / sorted.length) * 100);
  const frequent = [...dayCounts.entries()]
    .filter(([, c]) => c >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([day]) => day);
  let pattern_type: AttendancePattern['pattern_type'] = 'regular';
  if (rate < 75 || maxRun >= 5) pattern_type = 'concerning';
  else if (rate < 90 || maxRun >= 3) pattern_type = 'irregular';
  return {
    student_id: studentId,
    pattern_type,
    avg_attendance_rate: rate,
    frequent_absence_days: frequent,
    consecutive_absences: maxRun,
  };
}
