import { API_OPERATIONS } from '@brightpath/shared/api';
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

/**
 * Feature 63 FR-007: a legacy risk alert is a review-required cue, not an
 * at-risk finding. There is no severity, score or level. A cue is never
 * CONFIRMED_BY_HUMAN from a legacy flag.
 */
export type RiskAlertCueState = 'SUGGESTED' | 'UNDER_REVIEW' | 'DISMISSED';

export interface RiskAlert {
  alertId: string;
  studentId: string;
  state: RiskAlertCueState;
  reasonCodes: string[];
  limits: string;
  reviewRequired: true;
  createdAt: string | null;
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

/** The generated path of one published operation, without the transport's /api/v1 prefix. */
const at = (operation: keyof typeof API_OPERATIONS, ...segments: string[]) =>
  segments.reduce<string>((path, segment) => path.replace(/\{[^}]+\}/, () => segment), API_OPERATIONS[operation].path.replace(/^\/api\/v1/, ''));

export type RiskLevel =StudentRiskScore['risk_level'];

export interface RiskScoreFilters {
  classId?: string;
  gradeLevel?: string;
  riskLevel?: RiskLevel;
}

export async function fetchStudentRiskScores(_filters?: RiskScoreFilters): Promise<StudentRiskScore[]> {
  // No published operation lists scores; an empty list would read as "nobody".
  throw new Error('The risk score list is not available. No published operation reads it.');
}

export async function fetchStudentRiskScore(_studentId: string): Promise<StudentRiskScore | null> {
  throw new Error('Individual predictive risk scores are not available. No approved scoring or disclosure contract exists.');
}

export async function calculateRiskScore(studentId: string): Promise<StudentRiskScore> {
  const { data } = await backendApi.post<StudentRiskScore>(
    at('AnalyticsRiskController_calculate', studentId)
  );
  return data;
}

export async function bulkCalculateRiskScores(studentIds: string[]): Promise<StudentRiskScore[]> {
  const { data } = await backendApi.post<StudentRiskScore[]>(at('AnalyticsRiskController_calculateBulk'), {
    studentIds,
  });
  return data;
}

/**
 * Alert cue filters. `state` takes one cue state or several; the backend query
 * (RiskAlertsQueryDto) accepts a single `state`, so a multi-state filter is
 * applied to the fetched rows. There is no severity filter (FR-007).
 */
export interface RiskAlertFilters {
  state?: RiskAlertCueState | readonly RiskAlertCueState[];
}

/** Backend page body; a bare array is the legacy unpaged shape. */
type RiskAlertPageBody =
  | RiskAlert[]
  | { data: RiskAlert[]; meta?: { hasMore?: boolean; nextCursor?: string | null } };

/**
 * Lists every alert cue for the filters by following the backend's keyset
 * cursor, so the caller still receives the full list across backend pages.
 * INV-TRUTH-006: the accumulated list is capped (default
 * DEFAULT_MATERIALIZATION_LIMIT); exceeding it throws
 * RowMaterializationLimitError instead of loading without bound or truncating.
 */
export async function fetchRiskAlerts(
  filters?: RiskAlertFilters,
  options: MaterializationOptions = {},
): Promise<RiskAlert[]> {
  const limits = { resource: 'Risk alerts', ...options };
  const states = filters?.state === undefined ? undefined : new Set<RiskAlertCueState>([filters.state].flat());
  // The backend filters one state per request; several are narrowed here.
  const query = states?.size === 1 ? { state: [...states][0] } : {};
  const keep = (rows: RiskAlert[]) =>
    states && states.size > 1 ? rows.filter((row) => states.has(row.state)) : rows;
  const alerts: RiskAlert[] = [];
  let after: string | undefined;
  for (;;) {
    const { data } = await backendApi.get<RiskAlertPageBody>(
      at('AnalyticsRiskController_listAlerts'),
      { params: after ? { ...query, after } : query },
    );
    if (Array.isArray(data)) {
      assertWithinMaterializationLimit(alerts.length + data.length, limits);
      return keep([...alerts, ...data]);
    }
    assertWithinMaterializationLimit(alerts.length + data.data.length, limits);
    alerts.push(...data.data);
    const next = data.meta?.hasMore ? data.meta.nextCursor : null;
    if (!next) return keep(alerts);
    if (next === after) throw new Error('Risk alert paging did not advance');
    after = next;
  }
}

export async function acknowledgeRiskAlert(alertId: string): Promise<void> {
  await backendApi.post(at('RiskAlertsController_acknowledge', alertId));
}

export async function resolveRiskAlert(alertId: string, resolution?: string): Promise<void> {
  await backendApi.post(at('RiskAlertsController_resolve', alertId), { resolution });
}

export async function dismissRiskAlert(alertId: string, reason?: string): Promise<void> {
  await backendApi.post(at('RiskAlertsController_dismiss', alertId), { reason });
}

export async function fetchStudentGradeTrends(
  studentId: string,
  periods = 6
): Promise<GradeTrend[]> {
  const { data } = await backendApi.get<GradeTrend[]>(at('AnalyticsPredictiveController_gradeTrends', studentId), {
    params: { periods },
  });
  return data;
}

export async function fetchAttendancePatterns(
  studentId: string
): Promise<AttendancePattern | null> {
  try {
    const { data } = await backendApi.get<AttendancePattern>(
      at('AnalyticsPredictiveController_attendancePatterns', studentId)
    );
    return data;
  } catch {
    return null;
  }
}

export async function detectAttendancePatterns(studentId: string): Promise<AttendancePattern> {
  const { data } = await backendApi.post<AttendancePattern>(
    at('AnalyticsPredictiveController_detectPatterns', studentId)
  );
  return data;
}

export async function fetchRiskDashboardStats(): Promise<RiskDashboardStats> {
  // Zero totals would look like a measurement the server never made.
  throw new Error('Risk dashboard totals are not available. No published operation reads them.');
}

export * from './advanced-overview';
