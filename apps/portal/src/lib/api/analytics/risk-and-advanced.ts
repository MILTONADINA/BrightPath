import { backendApi } from '../backendApi';


// ============================================================================
// PREDICTIVE ANALYTICS
// ============================================================================

export interface StudentRiskScore {
  student_id: string;
  student_name?: string;
  risk_score: number;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  factors: Array<{ factor: string; weight: number; description: string }>;
  calculated_at: string;
}

export interface RiskAlert {
  id: string;
  student_id: string;
  student_name?: string;
  alert_type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  status: 'new' | 'acknowledged' | 'resolved' | 'dismissed';
  created_at: string;
  acknowledged_at?: string;
  resolved_at?: string;
}

export interface GradeTrend {
  period: string;
  average_grade: number;
  grade_change: number;
  subjects: Array<{ subject: string; average: number; trend: 'up' | 'down' | 'stable' }>;
}

export interface AttendancePattern {
  student_id: string;
  pattern_type: 'regular' | 'irregular' | 'concerning';
  avg_attendance_rate: number;
  frequent_absence_days: string[];
  consecutive_absences: number;
}

export interface RiskDashboardStats {
  total_students: number;
  at_risk_count: number;
  high_risk_count: number;
  critical_risk_count: number;
  avg_risk_score: number;
  pending_alerts: number;
}

export async function fetchStudentRiskScores(
  filters?: { classId?: string; gradeLevel?: string }
): Promise<StudentRiskScore[]> {
  // Predictive-risk scoring is a documented product deferral — no backend route
  // yet. Degrade to an empty list so the dashboard renders its empty state
  // instead of surfacing a load error.
  try {
    const { data } = await backendApi.get<StudentRiskScore[]>('/analytics/risk/scores', {
      params: filters,
    });
    return data ?? [];
  } catch {
    return [];
  }
}

export async function fetchStudentRiskScore(studentId: string): Promise<StudentRiskScore | null> {
  try {
    const { data } = await backendApi.get<StudentRiskScore>(`/analytics/risk/scores/${studentId}`);
    return data;
  } catch {
    return null;
  }
}

export async function calculateRiskScore(studentId: string): Promise<StudentRiskScore> {
  const { data } = await backendApi.post<StudentRiskScore>(`/analytics/risk/calculate/${studentId}`);
  return data;
}

export async function bulkCalculateRiskScores(
  studentIds: string[]
): Promise<StudentRiskScore[]> {
  const { data } = await backendApi.post<StudentRiskScore[]>('/analytics/risk/calculate-bulk', {
    studentIds,
  });
  return data;
}

export async function fetchRiskAlerts(
  filters?: { status?: string; severity?: string }
): Promise<RiskAlert[]> {
  const { data } = await backendApi.get<RiskAlert[]>('/analytics/risk/alerts', {
    params: filters,
  });
  return data;
}

export async function acknowledgeRiskAlert(alertId: string): Promise<void> {
  await backendApi.post(`/analytics/risk/alerts/${alertId}/acknowledge`);
}

export async function resolveRiskAlert(
  alertId: string,
  resolution?: string
): Promise<void> {
  await backendApi.post(`/analytics/risk/alerts/${alertId}/resolve`, { resolution });
}

export async function dismissRiskAlert(alertId: string, reason?: string): Promise<void> {
  await backendApi.post(`/analytics/risk/alerts/${alertId}/dismiss`, { reason });
}

export async function fetchStudentGradeTrends(
  studentId: string,
  periods = 6
): Promise<GradeTrend[]> {
  const { data } = await backendApi.get<GradeTrend[]>(`/analytics/grades/trends/${studentId}`, {
    params: { periods },
  });
  return data;
}

export async function fetchAttendancePatterns(
  studentId: string
): Promise<AttendancePattern | null> {
  try {
    const { data } = await backendApi.get<AttendancePattern>(
      `/analytics/attendance/patterns/${studentId}`
    );
    return data;
  } catch {
    return null;
  }
}

export async function detectAttendancePatterns(studentId: string): Promise<AttendancePattern> {
  const { data } = await backendApi.post<AttendancePattern>(
    `/analytics/attendance/detect-patterns/${studentId}`
  );
  return data;
}

export async function fetchRiskDashboardStats(): Promise<RiskDashboardStats> {
  return backendApi.get<RiskDashboardStats>('/analytics/risk/dashboard-stats').then((r) => r.data) // deferred feature — degrade to zeroed stats
    .catch(() => ({ total_students: 0, at_risk_count: 0, high_risk_count: 0, critical_risk_count: 0, avg_risk_score: 0, pending_alerts: 0 }));
}

// ============================================================================
// ADVANCED ANALYTICS
// ============================================================================

export interface AdvancedAnalyticsData {
  enrollment_trends: Array<{ month: string; count: number }>;
  revenue_trends: Array<{ month: string; revenue: number }>;
  performance_metrics: {
    avg_attendance: number;
    avg_grade: number;
    collection_rate: number;
  };
  top_performers: Array<{ id: string; name: string; score: number }>;
}

export async function fetchAdvancedAnalytics(): Promise<AdvancedAnalyticsData> {
  const { data } = await backendApi.get<AdvancedAnalyticsData>('/analytics/advanced/overview');
  return data;
}

// ============================================================================
// DASHBOARD ANALYTICS
// ============================================================================

export interface DashboardOverview {
  total_students: number;
  total_staff: number;
  total_classes: number;
  attendance_rate: number;
  collection_rate: number;
  pending_enrollments: number;
  recent_activity: Array<{ type: string; description: string; timestamp: string }>;
}

export interface AlertItem {
  id: string;
  type: 'warning' | 'error' | 'info';
  title: string;
  message: string;
  priority: 'low' | 'medium' | 'high';
  created_at: string;
  dismissed: boolean;
}

export interface PolicyTemplate {
  id: string;
  name: string;
  description?: string;
  category: string;
  content: Record<string, unknown>;
  is_default: boolean;
}

export async function fetchDashboardOverview(): Promise<DashboardOverview> {
  // Backend exposes the dashboard summary at /analytics/dashboard/stats (flat shape).
  // Map it into the DashboardOverview contract; tolerate an unexpected shape.
  const { data } = await backendApi.get<Record<string, unknown>>('/analytics/dashboard/stats');
  const d = (data ?? {}) as Record<string, unknown>;
  const num = (v: unknown): number => Number(v) || 0;
  return {
    total_students: num(d.totalStudents),
    total_staff: num(d.totalStaff),
    total_classes: num(d.totalClasses),
    attendance_rate: num(d.attendanceRate),
    collection_rate: num(d.collectionRate),
    pending_enrollments: num(d.pendingInvites),
    recent_activity: Array.isArray(d.recent_activity) ? (d.recent_activity as DashboardOverview['recent_activity']) : [],
  };
}

export async function fetchRecentAlerts(limit = 10): Promise<AlertItem[]> {
  const { data } = await backendApi.get<AlertItem[]>('/analytics/alerts/recent', {
    params: { limit },
  });
  return data;
}

export async function fetchPolicyTemplates(
  category?: string
): Promise<PolicyTemplate[]> {
  const { data } = await backendApi.get<PolicyTemplate[]>('/analytics/policy-templates', {
    params: category ? { category } : undefined,
  });
  return data;
}

// ============================================================================
// Analytics Overview
// ============================================================================

export interface AnalyticsOverviewData {
  totalStudents: number;
  attendanceRate: number;
  averageGPA: number;
  collectionRate: number;
  changeStudents: string;
  changeAttendance: string;
  changeGPA: string;
  changeCollection: string;
}

export async function fetchAnalyticsOverview(): Promise<AnalyticsOverviewData> {
  // Backend has no bare /analytics/overview; derive the overview KPIs from
  // /analytics/dashboard/stats. Period-over-period deltas are not provided, so
  // change fields default to "+0%".
  const { data } = await backendApi.get<Record<string, unknown>>('/analytics/dashboard/stats');
  const d = (data ?? {}) as Record<string, unknown>;
  const num = (v: unknown): number => Number(v) || 0;
  return {
    totalStudents: num(d.totalStudents),
    attendanceRate: num(d.attendanceRate),
    averageGPA: num(d.averageGPA),
    collectionRate: num(d.collectionRate),
    changeStudents: '+0%',
    changeAttendance: '+0%',
    changeGPA: '+0.00',
    changeCollection: '+0%',
  };
}

// ============================================================================
// Chart data helpers
// ============================================================================

export async function fetchStudentPerformanceChartData(params?: {
  classId?: string;
  subjectId?: string;
}): Promise<unknown[]> {
  const { data } = await backendApi.get('/analytics/charts/student-performance', { params });
  return data;
}

export async function fetchFinancialChartData(): Promise<unknown[]> {
  const { data } = await backendApi.get('/analytics/finance/trends');
  return data;
}

export async function fetchAttendanceChartData(): Promise<unknown[]> {
  const { data } = await backendApi.get('/analytics/attendance/by-class');
  return data;
}

export async function fetchEnrollmentChartData(): Promise<unknown[]> {
  const { data } = await backendApi.get('/analytics/charts/enrollment');
  return data;
}

