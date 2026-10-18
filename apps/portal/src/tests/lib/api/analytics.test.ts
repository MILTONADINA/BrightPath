/**
 * Tests for lib/api/analytics.ts
 *
 * Note: analytics.ts imports from '@/lib/api/backendApi'
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPut = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    put: (...args: unknown[]) => mockPut(...args),
  },
}));

import {
  getDashboardStats,
  decodeDashboardStats,
  getAttendanceTrends,
  getAttendanceByClass,
  getFinancialTrends,
  getRevenueByPaymentMethod,
  getAcademicPerformance,
  getTopPerformers,
  getOnboardingFunnelData,
  trackOnboardingEvent,
  fetchEngagementMetrics,
  getSchoolStats,
  getStudentEnrollmentStats,
  getOnboardingStats,
  getOnboardingProgress,
  getRecentSignups,
  fetchPerformanceMetrics,
  updateValidationRules,
} from '@/lib/api/analytics';

describe('api/analytics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: {} });
    mockPost.mockResolvedValue({ data: {} });
    mockPut.mockResolvedValue({ data: {} });
  });

  // Regression: updateValidationRules used to be a no-op stub that resolved
  // without persisting, so the admin ValidationSettings Save falsely reported
  // success. It must now PUT the rules to the real backend endpoint.
  it('updateValidationRules PUTs the rules to /analytics/validation-rules', async () => {
    const rules = { password_rules: { min_length: 8 } } as never;
    await updateValidationRules(rules, 'tenant-1');
    expect(mockPut).toHaveBeenCalledWith('/analytics/validation-rules', rules);
  });

  // ---- Dashboard ----

  it('getDashboardStats calls GET /analytics/dashboard/stats', async () => {
    mockGet.mockResolvedValue({
      data: {
        totalStudents: 1000,
        activeStudents: 980,
        totalStaff: 50,
        totalClasses: 20,
        attendanceRate: 0.95,
        collectionRate: 0.88,
        passRate: 0.9,
        revenue: '90071992547409.93',
        currency: 'USD',
        pendingInvites: 0,
      },
    });
    const result = await getDashboardStats();
    expect(mockGet).toHaveBeenCalledWith('/analytics/dashboard/stats');
    expect(result.totalStudents).toBe(1000);
    expect(result.attendanceRate).toBe(0.95);
    expect(result.revenue).toBe('90071992547409.93');
  });

  it('decodeDashboardStats rejects non-canonical exact-money strings', () => {
    expect(() =>
      decodeDashboardStats({ revenue: '090071992547409.93' }),
    ).toThrow(/Invalid dashboard revenue response/);
  });

  // ---- Attendance Analytics ----

  it('getAttendanceTrends calls GET /analytics/attendance/trends', async () => {
    mockGet.mockResolvedValue({ data: [{ date: '2026-01-01', present: 200, absent: 10, late: 5, total: 215, rate: 0.93 }] });
    const result = await getAttendanceTrends(30);
    expect(mockGet).toHaveBeenCalledWith('/analytics/attendance/trends', { params: { days: 30 } });
    expect(result).toHaveLength(1);
    expect(result[0].present).toBe(200);
  });

  it('getAttendanceTrends uses default 30 days', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await getAttendanceTrends();
    expect(mockGet).toHaveBeenCalledWith('/analytics/attendance/trends', { params: { days: 30 } });
  });

  it('getAttendanceByClass calls GET /analytics/attendance/by-class', async () => {
    mockGet.mockResolvedValue({ data: [{ date: '2026-01-01' }] });
    const result = await getAttendanceByClass('c1', '2026-01-01', '2026-01-31');
    expect(mockGet).toHaveBeenCalledWith('/analytics/attendance/by-class', {
      params: { classId: 'c1', startDate: '2026-01-01', endDate: '2026-01-31' },
    });
    expect(result).toBeDefined();
  });

  // ---- Financial Analytics ----

  it('getFinancialTrends calls GET /analytics/finance/trends', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          month: '2026-01',
          invoiced: '100000.00',
          collected: '85000.00',
          outstanding: '15000.00',
        },
      ],
    });
    const result = await getFinancialTrends(12);
    expect(mockGet).toHaveBeenCalledWith('/analytics/finance/trends', { params: { months: 12 } });
    expect(result[0].collected).toBe('85000.00');
  });

  it('getFinancialTrends rejects numeric wire money', async () => {
    mockGet.mockResolvedValue({
      data: [{
        month: '2026-01',
        invoiced: 9007199254740992,
        collected: '1.00',
        outstanding: '0.00',
      }],
    });

    await expect(getFinancialTrends()).rejects.toThrow(
      'Invalid financial trend invoiced at index 0',
    );
  });

  it('getFinancialTrends preserves exact values above MAX_SAFE_INTEGER', async () => {
    mockGet.mockResolvedValue({
      data: [{
        month: '2026-01',
        invoiced: '9007199254740993.01',
        collected: '9007199254740992.99',
        outstanding: '0.02',
      }],
    });

    const [trend] = await getFinancialTrends();
    expect(trend.invoiced).toBe('9007199254740993.01');
    expect(trend.collected).toBe('9007199254740992.99');
  });

  it('getRevenueByPaymentMethod calls GET /analytics/finance/revenue-by-method', async () => {
    mockGet.mockResolvedValue({
      data: { mpesa: '50000.00', cash: '20000.00' },
    });
    const result = await getRevenueByPaymentMethod('2026-01-01', '2026-03-31');
    expect(mockGet).toHaveBeenCalledWith('/analytics/finance/revenue-by-method', {
      params: { startDate: '2026-01-01', endDate: '2026-03-31' },
    });
    expect(result).toBeDefined();
  });

  // ---- Academic Analytics ----

  it('getAcademicPerformance calls GET /analytics/academic/performance', async () => {
    mockGet.mockResolvedValue({ data: [{ subjectId: 'sub1', subjectName: 'Math', averageScore: 72, passRate: 0.85, studentCount: 100 }] });
    const result = await getAcademicPerformance('t1', 'c1');
    expect(mockGet).toHaveBeenCalledWith('/analytics/academic/performance', { params: { termId: 't1', classId: 'c1' } });
    expect(result[0].subjectName).toBe('Math');
  });

  it('getTopPerformers calls GET /analytics/academic/top-performers', async () => {
    mockGet.mockResolvedValue({ data: [{ studentId: 's1', score: 98 }] });
    const result = await getTopPerformers('c1', 't1', 5);
    expect(mockGet).toHaveBeenCalledWith('/analytics/academic/top-performers', {
      params: { classId: 'c1', termId: 't1', limit: 5 },
    });
    expect(result).toBeDefined();
  });

  // ---- Onboarding Analytics ----

  it('getOnboardingFunnelData calls GET /analytics/onboarding/funnel', async () => {
    mockGet.mockResolvedValue({
      data: { total_started: 50, step_completion: [], overall_completion_rate: 0.8, avg_completion_time: 15 },
    });
    const result = await getOnboardingFunnelData('t1');
    expect(mockGet).toHaveBeenCalledWith('/analytics/onboarding/funnel', expect.any(Object));
    expect(result!.overall_completion_rate).toBe(0.8);
  });

  it('trackOnboardingEvent calls POST /analytics/onboarding/events', async () => {
    mockPost.mockResolvedValue({ data: {} });
    await trackOnboardingEvent('step_completed', 'school_setup');
    expect(mockPost).toHaveBeenCalledWith('/analytics/onboarding/events', expect.objectContaining({
      eventType: 'step_completed',
      stepName: 'school_setup',
    }));
  });

  it('fetchEngagementMetrics calls GET /analytics/engagement/metrics', async () => {
    mockGet.mockResolvedValue({ data: { logins: 100, assignmentSubmissions: 25, period: '30d' } });
    const result = await fetchEngagementMetrics(14);
    expect(mockGet).toHaveBeenCalledWith('/analytics/engagement/metrics');
    expect(result.logins).toBe(100);
  });

  // ---- School Statistics ----

  it('getSchoolStats calls GET /analytics/school/stats', async () => {
    mockGet.mockResolvedValue({ data: { totalStudents: 500, totalStaff: 40 } });
    const result = await getSchoolStats();
    expect(mockGet).toHaveBeenCalledWith('/analytics/school/stats');
    expect(result.totalStudents).toBe(500);
  });

  it('getStudentEnrollmentStats calls GET /analytics/student/enrollment-stats', async () => {
    mockGet.mockResolvedValue({ data: { enrolled: 480, new: 50 } });
    const result = await getStudentEnrollmentStats();
    expect(mockGet).toHaveBeenCalledWith('/analytics/student/enrollment-stats');
    expect(result).toBeDefined();
  });

  // ---- Onboarding Stats ----

  it('getOnboardingStats calls GET /analytics/onboarding/stats', async () => {
    mockGet.mockResolvedValue({ data: { totalProfiles: 100, completedProfiles: 80, pendingVerification: 10, completionRate: 0.8 } });
    const result = await getOnboardingStats();
    expect(mockGet).toHaveBeenCalledWith('/analytics/onboarding/stats');
    expect(result.completionRate).toBe(0.8);
  });

  it('getOnboardingProgress calls GET /organization/onboarding-state', async () => {
    mockGet.mockResolvedValue({ data: { current_step: 3 } });
    const result = await getOnboardingProgress('user1');
    expect(mockGet).toHaveBeenCalledWith('/organization/onboarding-state');
    expect(result).toBeDefined();
  });

  it('getRecentSignups calls GET /analytics/signups/recent', async () => {
    mockGet.mockResolvedValue({ data: [{ date: '2026-01-10', count: 5 }] });
    const result = await getRecentSignups(7);
    expect(mockGet).toHaveBeenCalledWith('/analytics/signups/recent', { params: { days: 7 } });
    expect(result).toBeDefined();
  });

  it('fetchPerformanceMetrics calls GET /analytics/performance/metrics', async () => {
    mockGet.mockResolvedValue({ data: [{ page_route: '/dashboard', metric_name: 'LCP', value: 1.2 }] });
    const result = await fetchPerformanceMetrics('t1');
    expect(mockGet).toHaveBeenCalledWith('/analytics/performance/metrics', { params: { tenantId: 't1' } });
    expect(result).toBeDefined();
  });
});
