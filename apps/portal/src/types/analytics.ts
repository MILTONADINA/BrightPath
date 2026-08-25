/**
 * Analytics type definitions
 */

export interface AdvancedAnalyticsData {
  /** Trusted server-derived scope represented by every overview figure. */
  scope: {
    level: "organization" | "tenant";
    organizationId: string | null;
  };
  overview: {
    totalStudents: number;
    /** Students enrolled this tenant-local month. */
    newEnrollments: number;
    /** Students withdrawn this tenant-local month. */
    withdrawals: number;
    /**
     * Completions over the trailing 12 months, graduated / (graduated +
     * withdrawn). `null` when nobody has left in that window — "no cohort has
     * completed yet" is not "a 0% graduation rate".
     */
    graduationRate: number | null;
    /** Denominator of graduationRate, so the UI can say what it is OF. */
    completedCohort: number;
    attendanceRate: number;
    averageGPA: number;
    collectionRate: number;
    topPerformers: number;
    passRate: number;
  };
  studentRankings: StudentRanking[];
}

export interface AttendanceTrendPoint {
  /** Short weekday label, e.g. "Mon". */
  day: string;
  /** Attendance rate for that day, 0-100 (one decimal). */
  value: number;
}

export interface AttendanceSummary {
  totalStudents: number;
  overallAttendanceRate: number;
  attendanceRateDelta: number;
  absentToday: number;
  lateArrivals: number;
  lateArrivalsDelta: number;
  chronicAbsence: number;
  weeklyTrend: AttendanceTrendPoint[];
}

export interface StudentRanking {
  id: string;
  name: string;
  avatarUrl?: string;
  score: number;
  rank: number;
}

export interface StudentAtRisk {
  id: string;
  name: string;
  admissionNumber: string;
  class: string;
  riskScore: number;
  riskLevel: "high" | "medium" | "low";
  reasons: string[];
  averageGrade: number;
  attendanceRate: number;
  interventions: string[];
}

export interface ClassPerformance {
  classId: string;
  className: string;
  averagePerformance: number;
  studentCount: number;
  assessmentCount: number;
}

/**
 * One row of GET /analytics/class-comparisons, named as the server names it
 * (backend/src/analytics/stats-class.service.ts).
 *
 * The previous declaration invented five fields the endpoint has never
 * emitted — `class`, `attendance`, `behavior`, `trend`, `change`, `rank` — and
 * the card read them straight off the wire object. `className` therefore
 * rendered blank, the rank chip rendered "#", and the Attendance and Behavior
 * bars sat at 0% for every class (Progress defaults an undefined value to 0),
 * so a school with 95% attendance was shown an empty bar.
 *
 * The list arrives sorted by averageScore descending, so rank is the index.
 */
export interface ClassComparison {
  classId: string;
  className: string;
  studentCount: number;
  averageScore: number;
  passRate: number;
  totalGrades: number;
}

export interface FeeCollectionAnalytics {
  totalInvoiced: number;
  totalPaid: number;
  totalOutstanding: number;
  /**
   * The denomination the SERVER narrowed these aggregates to
   * (`/finance/analytics/collection-rate` returns it). `null` when scope
   * resolution failed — which is "cannot say", not "KES".
   */
  currency: string | null;
  collectionRate: number;
  statusBreakdown: {
    paid: number;
    pending: number;
    /**
     * `null` when no comparable overdue aggregate could be read. It used to be
     * the literal 0 while all unpaid money sat in `pending`, so a school whose
     * debt was entirely past due saw a zero Overdue bar.
     */
    overdue: number | null;
  };
  invoiceCount: number;
}

export interface StudentEngagement {
  attendance: {
    score: number | null;
    change: number | null;
    trend: "up" | "down" | "stable" | null;
    description: string;
  };
  submissions: {
    score: number | null;
    change: number | null;
    trend: "up" | "down" | "stable" | null;
    description: string;
  };
  participation: {
    score: number | null;
    change: number | null;
    trend: "up" | "down" | "stable" | null;
    description: string;
  };
}
