/**
 * Analytics type definitions
 */

export interface AdvancedAnalyticsData {
  overview: {
    totalStudents: number;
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

export interface ClassComparison {
  class: string;
  averageScore: number;
  attendance: number;
  behavior: number;
  trend: "up" | "down" | "stable";
  change: number;
  rank: number;
}

export interface FeeCollectionAnalytics {
  totalInvoiced: number;
  totalPaid: number;
  totalOutstanding: number;
  collectionRate: number;
  statusBreakdown: {
    paid: number;
    pending: number;
    overdue: number;
  };
  invoiceCount: number;
}

export interface StudentEngagement {
  attendance: {
    score: number;
    change: number;
    trend: "up" | "down" | "stable";
    description: string;
  };
  submissions: {
    score: number;
    change: number;
    trend: "up" | "down" | "stable";
    description: string;
  };
  participation: {
    score: number;
    change: number;
    trend: "up" | "down" | "stable";
    description: string;
  };
}

