/**
 * Analytics API Service
 *
 * Handles various analytics and statistics calculations
 */

import { backendApi } from '../backendApi';
import { normalizeExactMoney } from '../../exact-money';
import type {
  AcademicPerformance,
  AttendanceTrend,
  DashboardStats,
  EngagementSummary,
  FinancialTrend,
  OnboardingFunnelData,
  OnboardingStatsResult,
  SchoolStats,
} from './core-types';
export * from './core-types';

// ============================================
// Dashboard Stats
// ============================================

export function decodeDashboardStats(data: unknown): DashboardStats {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new Error('Invalid dashboard statistics response');
  }
  const row = data as Record<string, unknown>;
  if (
    row.revenue !== undefined &&
    (typeof row.revenue !== 'string' ||
      normalizeExactMoney(row.revenue) !== row.revenue)
  ) {
    throw new Error('Invalid dashboard revenue response');
  }
  return row as unknown as DashboardStats;
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const { data } = await backendApi.get<unknown>('/analytics/dashboard/stats');
  return decodeDashboardStats(data);
}

// ============================================
// Attendance Analytics
// ============================================

export async function getAttendanceTrends(days = 30): Promise<AttendanceTrend[]> {
  const { data } = await backendApi.get<AttendanceTrend[]>('/analytics/attendance/trends', {
    params: { days },
  });
  return data;
}

export async function getAttendanceByClass(classId: string, startDate?: string, endDate?: string) {
  const { data } = await backendApi.get('/analytics/attendance/by-class', {
    params: { classId, startDate, endDate },
  });
  return data;
}

// ============================================
// Financial Analytics
// ============================================

export function decodeFinancialTrends(data: unknown): FinancialTrend[] {
  if (!Array.isArray(data)) {
    throw new Error('Invalid financial trends response');
  }
  return data.map((value, index) => {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error(`Invalid financial trend at index ${index}`);
    }
    const row = value as Record<string, unknown>;
    if (typeof row.month !== 'string') {
      throw new Error(`Invalid financial trend month at index ${index}`);
    }
    for (const field of ['invoiced', 'collected', 'outstanding'] as const) {
      const amount = row[field];
      if (typeof amount !== 'string' || normalizeExactMoney(amount) !== amount) {
        throw new Error(`Invalid financial trend ${field} at index ${index}`);
      }
    }
    return row as unknown as FinancialTrend;
  });
}

export async function getFinancialTrends(months = 12): Promise<FinancialTrend[]> {
  const { data } = await backendApi.get<unknown>('/analytics/finance/trends', {
    params: { months },
  });
  return decodeFinancialTrends(data);
}

export async function getRevenueByPaymentMethod(
  startDate?: string,
  endDate?: string,
): Promise<Record<string, string>> {
  const { data } = await backendApi.get<Record<string, string>>(
    '/analytics/finance/revenue-by-method',
    { params: { startDate, endDate } },
  );
  return data;
}

// ============================================
// Academic Analytics
// ============================================

export async function getAcademicPerformance(
  termId?: string,
  classId?: string
): Promise<AcademicPerformance[]> {
  const { data } = await backendApi.get<AcademicPerformance[]>('/analytics/academic/performance', {
    params: { termId, classId },
  });
  return data;
}

export async function getTopPerformers(classId: string, termId: string, limit = 10) {
  const { data } = await backendApi.get('/analytics/academic/top-performers', {
    params: { classId, termId, limit },
  });
  return data;
}

// ============================================
// Onboarding Analytics
// ============================================

export async function getOnboardingFunnelData(
  _tenantId: string,
  startDate?: Date,
  endDate?: Date
): Promise<OnboardingFunnelData | null> {
  const { data } = await backendApi.get<OnboardingFunnelData>('/analytics/onboarding/funnel', {
    params: { startDate: startDate?.toISOString(), endDate: endDate?.toISOString() },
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
    eventType,
    stepName,
    startedAt,
    completedAt,
    metadata,
  });
}

export async function fetchEngagementMetrics(_days: number = 30): Promise<EngagementSummary> {
  const { data } = await backendApi.get<EngagementSummary>('/analytics/engagement/metrics');
  if (
    !data ||
    !Number.isFinite(data.logins) ||
    !Number.isFinite(data.assignmentSubmissions) ||
    typeof data.period !== 'string'
  ) {
    throw new Error('Invalid engagement summary response');
  }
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
