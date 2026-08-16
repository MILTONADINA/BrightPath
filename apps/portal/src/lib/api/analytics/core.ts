/**
 * Analytics API Service
 * 
 * Handles various analytics and statistics calculations
 */

import { backendApi } from '../backendApi';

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
    storage_gb?: number;
    periodStart?: string;
    periodEnd?: string;
    // null = the backend does not track per-tenant API calls (honest "not tracked")
    api_calls?: number | null;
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
    const { data } = await backendApi.get<EngagementMetrics[] | { data?: EngagementMetrics[] }>(
        '/analytics/engagement/metrics',
        { params: { days } },
    );
    // The backend may return a summary object (or a paginated envelope) rather
    // than a per-day array — always hand back an array so consumers can safely
    // call .filter / .reduce.
    if (Array.isArray(data)) return data;
    const inner = (data as { data?: EngagementMetrics[] })?.data;
    return Array.isArray(inner) ? inner : [];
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
