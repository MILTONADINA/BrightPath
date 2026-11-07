import { backendApi } from '../backendApi';
import {
  assertWithinMaterializationLimit,
  type MaterializationOptions,
} from '../pagination';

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

export async function fetchStudentRiskScores(filters?: {
  classId?: string;
  gradeLevel?: string;
}): Promise<StudentRiskScore[]> {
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
  const { data } = await backendApi.post<StudentRiskScore>(
    `/analytics/risk/calculate/${studentId}`
  );
  return data;
}

export async function bulkCalculateRiskScores(studentIds: string[]): Promise<StudentRiskScore[]> {
  const { data } = await backendApi.post<StudentRiskScore[]>('/analytics/risk/calculate-bulk', {
    studentIds,
  });
  return data;
}

/** Backend page body; a bare array is the legacy unpaged shape. */
type RiskAlertPageBody =
  | RiskAlert[]
  | { data: RiskAlert[]; meta?: { hasMore?: boolean; nextCursor?: string | null } };

/**
 * Lists every risk alert for the filters by following the backend's keyset
 * cursor, so the caller still receives the full list across backend pages.
 * INV-TRUTH-006: the accumulated list is capped (default
 * DEFAULT_MATERIALIZATION_LIMIT); exceeding it throws
 * RowMaterializationLimitError instead of loading without bound or truncating.
 */
export async function fetchRiskAlerts(
  filters?: {
    status?: string;
    severity?: string;
  },
  options: MaterializationOptions = {},
): Promise<RiskAlert[]> {
  const limits = { resource: 'Risk alerts', ...options };
  const alerts: RiskAlert[] = [];
  let after: string | undefined;
  for (;;) {
    const { data } = await backendApi.get<RiskAlertPageBody>(
      '/analytics/risk/alerts',
      { params: after ? { ...filters, after } : filters },
    );
    if (Array.isArray(data)) {
      assertWithinMaterializationLimit(alerts.length + data.length, limits);
      return [...alerts, ...data];
    }
    assertWithinMaterializationLimit(alerts.length + data.data.length, limits);
    alerts.push(...data.data);
    const next = data.meta?.hasMore ? data.meta.nextCursor : null;
    if (!next) return alerts;
    if (next === after) throw new Error('Risk alert paging did not advance');
    after = next;
  }
}

export async function acknowledgeRiskAlert(alertId: string): Promise<void> {
  await backendApi.post(`/analytics/risk/alerts/${alertId}/acknowledge`);
}

export async function resolveRiskAlert(alertId: string, resolution?: string): Promise<void> {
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
  return backendApi
    .get<RiskDashboardStats>('/analytics/risk/dashboard-stats')
    .then((r) => r.data) // deferred feature — degrade to zeroed stats
    .catch(() => ({
      total_students: 0,
      at_risk_count: 0,
      high_risk_count: 0,
      critical_risk_count: 0,
      avg_risk_score: 0,
      pending_alerts: 0,
    }));
}

export * from './advanced-overview';
