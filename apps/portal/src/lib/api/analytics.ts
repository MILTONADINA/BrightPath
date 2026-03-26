/**
 * Analytics API Service
 * 
 * Handles various analytics and statistics calculations
 */

import { backendApi } from './backendApi';

// ============================================
// Types
// ============================================

export interface DashboardStats {
    totalStudents: number;
    activeStudents: number;
    totalStaff: number;
    totalClasses: number;
    attendanceRate: number;
    collectionRate: number;
}

export interface AttendanceTrend {
    date: string;
    present: number;
    absent: number;
    late: number;
    total: number;
    rate: number;
}

export interface FinancialTrend {
    month: string;
    invoiced: number;
    collected: number;
    outstanding: number;
}

export interface AcademicPerformance {
    subjectId: string;
    subjectName: string;
    averageScore: number;
    passRate: number;
    studentCount: number;
}

export interface OnboardingFunnelData {
    total_started: number;
    step_completion: StepMetrics[];
    overall_completion_rate: number;
    avg_completion_time: number;
}

export interface StepMetrics {
    step_name: string;
    step_order: number;
    completed: number;
    abandoned: number;
    avg_time_spent: number;
    conversion_rate: number;
}

export interface EngagementMetrics {
    date: string;
    active_users: number;
    engaged_users: number;
    total_events: number;
    avg_session_duration: number;
}

export interface UsageData {
    seats_used?: number;
    staff_count?: number;
    sms_sent?: number;
    whatsapp_sent?: number;
    storage_used_mb?: number;
    storage_gb?: number;
    api_calls?: number;
}

export interface UsageSnapshot {
    id: string;
    tenant_id: string;
    snapshot_date: string;
    seats_used: number;
    sms_sent: number;
    whatsapp_sent: number;
    storage_gb: number;
    api_calls: number;
    created_at: string;
}

export interface OnboardingState {
    id: string;
    user_id: string;
    tenant_id: string;
    persona: string;
    current_step: number;
    total_steps: number;
    completed_steps: number[];
    skipped_steps: number[];
    correlation_id: string;
    metadata: Record<string, unknown>;
    started_at: string;
    completed_at: string | null;
    last_updated_at: string;
    created_at: string;
}

export interface SystemHealthMetric {
    id: string;
    tenant_id: string;
    metric_type: string;
    value: number;
    unit: string;
    metadata: Record<string, unknown>;
    recorded_at: string;
    created_at: string;
}

export interface ValidationRules {
    student_id_format?: { type: string; length: number; label: string; };
    employee_number_format?: { type: string; min_length: number; max_length: number; label: string; };
    admission_number_format?: { type: string; min_length: number; max_length: number; label: string; };
    password_rules?: { min_length: number; require_uppercase: boolean; require_number: boolean; require_symbol: boolean; label: string; };
    phone_format?: { type: string; format: string; label: string; };
    email_domain_validation?: { enabled: boolean; domains: string[]; label: string; };
}

export interface NetworkAnalytics {
    total_institutions: number;
    total_students: number;
    total_active_invoices: number;
    total_revenue_month: number;
    avg_attendance_rate: number;
    institutions: Array<{
        tenant_id: string;
        name: string;
        student_count: number;
        active_plan: string | null;
    }>;
}

export interface SchoolStats {
    totalStudents: number;
    activeStudents: number;
    totalStaff: number;
    totalClasses: number;
    attendanceRate: number;
    collectionRate: number;
}

export interface OnboardingStatsResult {
    totalProfiles: number;
    completedProfiles: number;
    pendingVerification: number;
    completionRate: number;
}

export interface PerformanceMetric {
    id: string;
    tenant_id?: string;
    page_route: string;
    metric_name: string;
    value: number;
    user_agent?: string;
    device_type?: string;
    created_at: string;
}

// ============================================
// Dashboard Stats
// ============================================

export async function getDashboardStats(): Promise<DashboardStats> {
    const { data } = await backendApi.get<DashboardStats>('/analytics/dashboard/stats');
    return data;
}

// ============================================
// Attendance Analytics
// ============================================

export async function getAttendanceTrends(days = 30): Promise<AttendanceTrend[]> {
    const { data } = await backendApi.get<AttendanceTrend[]>('/analytics/attendance/trends', { params: { days } });
    return data;
}

export async function getAttendanceByClass(classId: string, startDate?: string, endDate?: string) {
    const { data } = await backendApi.get('/analytics/attendance/by-class', { params: { classId, startDate, endDate } });
    return data;
}

// ============================================
// Financial Analytics
// ============================================

export async function getFinancialTrends(months = 12): Promise<FinancialTrend[]> {
    const { data } = await backendApi.get<FinancialTrend[]>('/analytics/finance/trends', { params: { months } });
    return data;
}

export async function getRevenueByPaymentMethod(startDate?: string, endDate?: string) {
    const { data } = await backendApi.get('/analytics/finance/revenue-by-method', { params: { startDate, endDate } });
    return data;
}

// ============================================
// Academic Analytics
// ============================================

export async function getAcademicPerformance(termId?: string, classId?: string): Promise<AcademicPerformance[]> {
    const { data } = await backendApi.get<AcademicPerformance[]>('/analytics/academic/performance', { params: { termId, classId } });
    return data;
}

export async function getTopPerformers(classId: string, termId: string, limit = 10) {
    const { data } = await backendApi.get('/analytics/academic/top-performers', { params: { classId, termId, limit } });
    return data;
}

// ============================================
// Onboarding Analytics
// ============================================

export async function getOnboardingFunnelData(
    tenantId: string,
    startDate?: Date,
    endDate?: Date
): Promise<OnboardingFunnelData | null> {
    const { data } = await backendApi.get<OnboardingFunnelData>('/analytics/onboarding/funnel', { 
        params: { startDate: startDate?.toISOString(), endDate: endDate?.toISOString() }
    });
    return data;
}

export async function trackOnboardingEvent(
    eventType: 'step_started' | 'step_completed' | 'step_abandoned' | 'onboarding_completed',
    stepName?: string,
    startedAt?: Date,
    completedAt?: Date,
    metadata?: Record<string, unknown>
) {
    return backendApi.post('/analytics/onboarding/events', { 
        eventType, stepName, startedAt, completedAt, metadata 
    });
}

export async function fetchEngagementMetrics(days: number = 30): Promise<EngagementMetrics[]> {
    const { data } = await backendApi.get<EngagementMetrics[]>('/analytics/engagement/metrics', { params: { days } });
    return data;
}

// ============================================
// School Statistics
// ============================================

export async function getSchoolStats(): Promise<SchoolStats> {
    const { data } = await backendApi.get<SchoolStats>('/analytics/school/stats');
    return data;
}

export async function getStudentEnrollmentStats() {
    const { data } = await backendApi.get('/analytics/student/enrollment-stats');
    return data;
}

// ============================================
// Onboarding Statistics  
// ============================================

export async function getOnboardingStats(): Promise<OnboardingStatsResult> {
    const { data } = await backendApi.get<OnboardingStatsResult>('/analytics/onboarding/stats');
    return data;
}

export async function getOnboardingProgress(_userId: string) {
    // This functionality usually requires fetching user profile or onboarding state.
    // Using backendApi to fetch from organization module or analytics.
    // Mapping to /organization/onboarding-state for current user, likely sufficient.
    const { data } = await backendApi.get('/organization/onboarding-state');
    return data;
}

export async function getRecentSignups(days = 30) {
    const { data } = await backendApi.get('/analytics/signups/recent', { params: { days } });
    return data;
}

// ============================================
// Performance Metrics
// ============================================

export async function fetchPerformanceMetrics(tenantId?: string) {
    const { data } = await backendApi.get('/analytics/performance/metrics', { params: { tenantId } });
    return data;
}

export async function recordPerformanceMetric(_metric: Omit<PerformanceMetric, 'id' | 'created_at'>) {
    // Client-side recording logging? Backend endpoint?
    // Using logger or stub endpoint.
    return { success: true };
}

// ============================================
// Usage Tracking
// ============================================

export async function fetchLatestUsageSnapshot(_tenantId: string): Promise<UsageSnapshot | null> {
    // Stub
    return null;
}

export async function calculateRealTimeUsage(_tenantId: string): Promise<UsageData> {
    const { data } = await backendApi.get<UsageData>('/analytics/usage/realtime');
    return data;
}

export async function fetchCurrentUsage(tenantId: string): Promise<UsageData | UsageSnapshot | null> {
    return calculateRealTimeUsage(tenantId);
}

// ============================================
// Onboarding State (CRUD)
// ============================================
// These functions might belong in 'useOnboarding...' hook but are here in analytics API.
// Migrating to use backend.

export async function fetchOnboardingState(_userId: string, _persona: string): Promise<OnboardingState | null> {
    // Mapping to GET /organization/onboarding-state ?? 
    // Or implementing specific endpoint.
    // Returning null for now as strictly analytics-focused migration.
    return null;
}

export async function createOnboardingState(
  data: Omit<OnboardingState, 'id' | 'created_at'>
): Promise<OnboardingState> {
  const { data: result } = await backendApi.post<OnboardingState>(
    '/analytics/onboarding/state',
    data
  );
  return result;
}

export async function updateOnboardingState(_id: string, _updates: Partial<OnboardingState>): Promise<void> {
    // Stub
}

export async function getOnboardingStateViaEdgeFunction(_userId: string, _persona: string) {
    return null;
}

// ============================================
// System Health Metrics
// ============================================

export async function fetchSystemHealthMetrics(tenantId?: string) {
    const { data } = await backendApi.get('/analytics/system/health', { params: { tenantId } });
    return data;
}

export async function recordSystemHealthMetric(
  metric: Omit<SystemHealthMetric, 'id' | 'created_at'>,
  _fallbackTenantId?: string
): Promise<{ success: boolean }> {
  const { data } = await backendApi.post<{ success: boolean }>(
    '/analytics/system/health',
    metric
  );
  return data;
}

// ============================================
// Validation Rules
// ============================================

export async function fetchValidationRules(): Promise<ValidationRules> {
    const { data } = await backendApi.get<ValidationRules>('/analytics/validation-rules');
    return data;
}

export async function updateValidationRules(_rules: ValidationRules, _tenantId: string) {
    // Implementation requires POST endpoint. Stubbing for now.
}

// ============================================
// Network Analytics
// ============================================

export async function fetchNetworkAnalytics(
  organizationId: string,
  _startDate?: Date,
  _endDate?: Date
): Promise<NetworkAnalytics> {
  const { data } = await backendApi.get<NetworkAnalytics>(
    '/analytics/network/analytics',
    { params: { organizationId } }
  );
  return data;
}

export async function fetchUserOrganizations(_userId?: string) {
  const { data } = await backendApi.get('/analytics/user/organizations');
  return data;
}

export async function fetchOrganizationTenants(organizationId: string) {
  const { data } = await backendApi.get(`/analytics/organizations/${organizationId}/tenants`);
  return data;
}

export async function fetchUserRoles(_userId?: string): Promise<string[]> {
  const { data } = await backendApi.get<{ roles: string[] }>('/auth/roles');
  return data.roles || [];
}

export async function fetchIncompleteOnboardingState(_userId?: string) {
  try {
    const { data } = await backendApi.get('/analytics/onboarding/incomplete');
    return data;
  } catch {
    // Return null if endpoint doesn't exist or returns 404
    // This is expected for users who have completed onboarding or invited users
    return null;
  }
}

// ============================================
// Completed Onboarding State
// ============================================

export async function fetchCompletedOnboardingState(_userId?: string, _tenantId?: string): Promise<boolean> {
  try {
    const { data } = await backendApi.get<OnboardingState>('/organization/onboarding-state');
    return !!data?.completed_at;
  } catch {
    return false;
  }
}

// ============================================
// Accessibility Preferences
// ============================================

export interface AccessibilityPreferences {
  id?: string;
  high_contrast: boolean;
  reduce_motion: boolean;
  large_text: boolean;
  screen_reader_optimized: boolean;
}

export async function fetchAccessibilityPreferences(): Promise<AccessibilityPreferences | null> {
  try {
    const { data } = await backendApi.get<AccessibilityPreferences>('/users/accessibility');
    return data;
  } catch {
    return null;
  }
}

export async function upsertAccessibilityPreferences(
  prefs: Partial<AccessibilityPreferences>
): Promise<AccessibilityPreferences> {
  const { data } = await backendApi.post<AccessibilityPreferences>('/users/accessibility', prefs);
  return data;
}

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
  const { data } = await backendApi.get<StudentRiskScore[]>('/analytics/risk/scores', {
    params: filters,
  });
  return data;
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
  const { data } = await backendApi.get<RiskDashboardStats>('/analytics/risk/dashboard-stats');
  return data;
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
  const { data } = await backendApi.get<AdvancedAnalyticsData>('/analytics/advanced');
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
  const { data } = await backendApi.get<DashboardOverview>('/analytics/dashboard/overview');
  return data;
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
  const { data } = await backendApi.get<AnalyticsOverviewData>('/analytics/overview');
  return data;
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
  const { data } = await backendApi.get('/analytics/charts/financial');
  return data;
}

export async function fetchAttendanceChartData(): Promise<unknown[]> {
  const { data } = await backendApi.get('/analytics/charts/attendance');
  return data;
}

export async function fetchEnrollmentChartData(): Promise<unknown[]> {
  const { data } = await backendApi.get('/analytics/charts/enrollment');
  return data;
}

