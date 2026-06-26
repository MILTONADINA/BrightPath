export interface AttendanceTrendPoint {
  /** Short weekday label, e.g. "Mon". */
  day: string;
  /** Attendance rate for that day, 0–100 (one decimal). */
  value: number;
}

export interface AttendanceSummary {
  totalStudents: number;
  /** Present share over the trailing 7 days, 0–100 (one decimal). */
  overallAttendanceRate: number;
  /** Point change vs the prior 7-day window (one decimal). */
  attendanceRateDelta: number;
  absentToday: number;
  lateArrivals: number;
  /** Change in late arrivals vs yesterday (positive = more today). */
  lateArrivalsDelta: number;
  /** Students below 80% attendance over the trailing 7 days. */
  chronicAbsence: number;
  /** Per-day attendance rate for the trailing week, oldest → newest. */
  weeklyTrend: AttendanceTrendPoint[];
}

export interface AttendanceDailyRow {
  day: string;
  status: string;
  count: number;
}

export interface AttendanceStudentRateRow {
  total: number;
  present: number;
}

const CHRONIC_THRESHOLD = 0.8;

export function shiftDate(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

function weekdayLabel(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'short',
    timeZone: 'UTC',
  });
}

export function emptyAttendanceSummary(): AttendanceSummary {
  return {
    totalStudents: 0,
    overallAttendanceRate: 0,
    attendanceRateDelta: 0,
    absentToday: 0,
    lateArrivals: 0,
    lateArrivalsDelta: 0,
    chronicAbsence: 0,
    weeklyTrend: [],
  };
}

interface DayBucket {
  total: number;
  present: number;
  late: number;
  absent: number;
}

/**
 * Pure assembly of the attendance summary from raw daily/per-student rows.
 * Kept separate from the service so AttendanceSummaryService stays under the
 * 200-line backend cap and the math is unit-testable without Prisma.
 */
export function assembleAttendanceSummary(input: {
  totalStudents: number;
  daily: AttendanceDailyRow[];
  studentRates: AttendanceStudentRateRow[];
  today: string;
  yesterday: string;
  weekStart: string;
}): AttendanceSummary {
  const { daily, today, yesterday, weekStart } = input;
  const byDay = new Map<string, DayBucket>();
  for (const r of daily) {
    const e = byDay.get(r.day) ?? { total: 0, present: 0, late: 0, absent: 0 };
    e.total += r.count;
    if (r.status === 'present') e.present += r.count;
    else if (r.status === 'late') e.late += r.count;
    else if (r.status === 'absent') e.absent += r.count;
    byDay.set(r.day, e);
  }

  const rateOver = (from: string, to: string): number => {
    let present = 0;
    let total = 0;
    for (const [day, e] of byDay) {
      if (day >= from && day <= to) {
        present += e.present;
        total += e.total;
      }
    }
    return total > 0 ? Math.round((present / total) * 1000) / 10 : 0;
  };

  const overallAttendanceRate = rateOver(weekStart, today);
  const prevWindow = rateOver(shiftDate(weekStart, 7), shiftDate(weekStart, 1));
  const attendanceRateDelta =
    prevWindow > 0
      ? Math.round((overallAttendanceRate - prevWindow) * 10) / 10
      : 0;

  const todayRow = byDay.get(today);
  const lateArrivals = todayRow?.late ?? 0;
  const lateArrivalsDelta = lateArrivals - (byDay.get(yesterday)?.late ?? 0);

  const chronicAbsence = input.studentRates.filter(
    (s) => s.total > 0 && s.present / s.total < CHRONIC_THRESHOLD,
  ).length;

  const weeklyTrend: AttendanceTrendPoint[] = [];
  for (let i = 6; i >= 0; i--) {
    const day = shiftDate(today, i);
    const e = byDay.get(day);
    if (!e || e.total === 0) continue;
    weeklyTrend.push({
      day: weekdayLabel(day),
      value: Math.round((e.present / e.total) * 1000) / 10,
    });
  }

  return {
    totalStudents: input.totalStudents,
    overallAttendanceRate,
    attendanceRateDelta,
    absentToday: todayRow?.absent ?? 0,
    lateArrivals,
    lateArrivalsDelta,
    chronicAbsence,
    weeklyTrend,
  };
}
