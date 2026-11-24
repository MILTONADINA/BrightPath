import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
  },
}));

// Role names are read for the signed-in principal only (the session-scoped
// shared read keys on it); every other analytics call is transport-only.
vi.mock('@/lib/api/auth/web-session', () => ({
  currentWebSessionPrincipal: () => ({ userId: 'u1', assurance: 'aal1' }),
}));

import { backendApi } from '@/lib/api/backendApi';
import { resetSessionRoles } from '@/lib/auth/session-roles';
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
  recordPerformanceMetric,
  fetchLatestUsageSnapshot,
  calculateRealTimeUsage,
  fetchCurrentUsage,
  fetchOnboardingState,
  createOnboardingState,
  updateOnboardingState,
  getOnboardingStateViaEdgeFunction,
  fetchSystemHealthMetrics,
  fetchValidationRules,
  updateValidationRules,
  fetchNetworkAnalytics,
  fetchUserOrganizations,
  fetchOrganizationTenants,
  fetchUserRoles,
  fetchIncompleteOnboardingState,
  fetchCompletedOnboardingState,
  fetchAccessibilityPreferences,
  upsertAccessibilityPreferences,
  fetchStudentRiskScores,
  fetchStudentRiskScore,
  calculateRiskScore,
  bulkCalculateRiskScores,
  fetchRiskAlerts,
  acknowledgeRiskAlert,
  resolveRiskAlert,
  dismissRiskAlert,
  fetchStudentGradeTrends,
  fetchAttendancePatterns,
  detectAttendancePatterns,
  fetchRiskDashboardStats,
  fetchAdvancedAnalytics,
  fetchDashboardOverview,
  fetchRecentAlerts,
  fetchPolicyTemplates,
  fetchAnalyticsOverview,
  fetchStudentPerformanceChartData,
  fetchFinancialChartData,
  fetchEnrollmentChartData,
} from '@/lib/api/analytics';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);
const mockPatch = vi.mocked(backendApi.patch);
const mockPut = vi.mocked(backendApi.put);

describe('Analytics API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // =========================================================================
  // DASHBOARD STATS
  // =========================================================================

  describe('getDashboardStats', () => {
    it('should fetch dashboard stats', async () => {
      const stats = {
        totalStudents: 100,
        activeStudents: 90,
        totalStaff: 20,
        totalClasses: 10,
        attendanceRate: 95,
        collectionRate: 80,
        passRate: 75,
        revenue: '90071992547409.93',
        currency: 'USD',
        pendingInvites: 2,
      };
      mockGet.mockResolvedValue({ data: stats } as never);
      const result = await getDashboardStats();
      expect(mockGet).toHaveBeenCalledWith('/analytics/dashboard/stats');
      expect(result).toEqual(stats);
    });

    it('rejects a numeric dashboard revenue instead of accepting a JSON number', () => {
      expect(() =>
        decodeDashboardStats({
          totalStudents: 1,
          activeStudents: 1,
          totalStaff: 1,
          totalClasses: 1,
          attendanceRate: 100,
          passRate: 100,
          revenue: 1,
          currency: 'USD',
          pendingInvites: 0,
        }),
      ).toThrow(/Invalid dashboard revenue response/);
    });
  });

  // =========================================================================
  // ATTENDANCE ANALYTICS
  // =========================================================================

  describe('getAttendanceTrends', () => {
    it('should fetch attendance trends with default days', async () => {
      mockGet.mockResolvedValue({
        data: [{ date: '2024-01-01', present: 90, absent: 10, late: 5, total: 100, rate: 90 }],
      } as never);
      const result = await getAttendanceTrends();
      expect(mockGet).toHaveBeenCalledWith('/analytics/attendance/trends', {
        params: { days: 30 },
      });
      expect(result).toHaveLength(1);
    });

    it('should pass custom days param', async () => {
      mockGet.mockResolvedValue({ data: [] } as never);
      await getAttendanceTrends(7);
      expect(mockGet).toHaveBeenCalledWith('/analytics/attendance/trends', { params: { days: 7 } });
    });
  });

  describe('getAttendanceByClass', () => {
    it('should fetch attendance by class', async () => {
      mockGet.mockResolvedValue({ data: { present: 25, absent: 5 } } as never);
      const result = await getAttendanceByClass('c1', '2024-01-01', '2024-01-31');
      expect(mockGet).toHaveBeenCalledWith('/analytics/attendance/by-class', {
        params: { classId: 'c1', startDate: '2024-01-01', endDate: '2024-01-31' },
      });
      expect(result).toEqual({ present: 25, absent: 5 });
    });
  });

  // =========================================================================
  // FINANCIAL ANALYTICS
  // =========================================================================

  describe('getFinancialTrends', () => {
    it('should fetch financial trends with default months', async () => {
      mockGet.mockResolvedValue({
        data: [
          {
            month: 'Jan',
            invoiced: '1000.00',
            collected: '800.00',
            outstanding: '200.00',
          },
        ],
      } as never);
      const result = await getFinancialTrends();
      expect(mockGet).toHaveBeenCalledWith('/analytics/finance/trends', { params: { months: 12 } });
      expect(result).toHaveLength(1);
    });

    it('should pass custom months param', async () => {
      mockGet.mockResolvedValue({ data: [] } as never);
      await getFinancialTrends(6);
      expect(mockGet).toHaveBeenCalledWith('/analytics/finance/trends', { params: { months: 6 } });
    });
  });

  describe('getRevenueByPaymentMethod', () => {
    it('should fetch revenue by payment method', async () => {
      mockGet.mockResolvedValue({
        data: { mpesa: '5000.00', card: '3000.00' },
      } as never);
      const result = await getRevenueByPaymentMethod('2024-01-01', '2024-06-30');
      expect(mockGet).toHaveBeenCalledWith('/analytics/finance/revenue-by-method', {
        params: { startDate: '2024-01-01', endDate: '2024-06-30' },
      });
      expect(result).toEqual({ mpesa: '5000.00', card: '3000.00' });
    });
  });

  // =========================================================================
  // ACADEMIC ANALYTICS
  // =========================================================================

  describe('getAcademicPerformance', () => {
    it('should fetch academic performance', async () => {
      const perf = [
        { subjectId: 's1', subjectName: 'Math', averageScore: 75, passRate: 85, studentCount: 30 },
      ];
      mockGet.mockResolvedValue({ data: perf } as never);
      const result = await getAcademicPerformance('term1', 'class1');
      expect(mockGet).toHaveBeenCalledWith('/analytics/academic/performance', {
        params: { termId: 'term1', classId: 'class1' },
      });
      expect(result).toEqual(perf);
    });
  });

  describe('getTopPerformers', () => {
    it('should fetch top performers with default limit', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 's1', name: 'John', score: 95 }] } as never);
      const result = await getTopPerformers('c1', 't1');
      expect(mockGet).toHaveBeenCalledWith('/analytics/academic/top-performers', {
        params: { classId: 'c1', termId: 't1', limit: 10 },
      });
      expect(result).toHaveLength(1);
    });
  });

  // =========================================================================
  // ONBOARDING ANALYTICS
  // =========================================================================

  describe('getOnboardingFunnelData', () => {
    it('should fetch onboarding funnel data', async () => {
      const funnel = {
        total_started: 100,
        step_completion: [],
        overall_completion_rate: 80,
        avg_completion_time: 300,
      };
      mockGet.mockResolvedValue({ data: funnel } as never);
      const start = new Date('2024-01-01');
      const end = new Date('2024-06-30');
      const result = await getOnboardingFunnelData('t1', start, end);
      expect(mockGet).toHaveBeenCalledWith('/analytics/onboarding/funnel', {
        params: { startDate: start.toISOString(), endDate: end.toISOString() },
      });
      expect(result).toEqual(funnel);
    });
  });

  describe('trackOnboardingEvent', () => {
    it('should post onboarding event', async () => {
      mockPost.mockResolvedValue({ data: {} } as never);
      await trackOnboardingEvent('step_completed', 'step_1', new Date(), new Date(), {
        key: 'val',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/analytics/onboarding/events',
        expect.objectContaining({
          eventType: 'step_completed',
          stepName: 'step_1',
        })
      );
    });
  });

  describe('fetchEngagementMetrics', () => {
    it('should fetch engagement metrics with default days', async () => {
      mockGet.mockResolvedValue({
        data: { logins: 50, assignmentSubmissions: 8, period: '30d' },
      } as never);
      const result = await fetchEngagementMetrics();
      expect(mockGet).toHaveBeenCalledWith('/analytics/engagement/metrics');
      expect(result.logins).toBe(50);
    });
  });

  // =========================================================================
  // SCHOOL STATISTICS
  // =========================================================================

  describe('getSchoolStats', () => {
    it('should fetch school stats', async () => {
      const stats = {
        totalStudents: 200,
        activeStudents: 190,
        totalStaff: 30,
        totalClasses: 15,
        attendanceRate: 92,
        collectionRate: 78,
      };
      mockGet.mockResolvedValue({ data: stats } as never);
      const result = await getSchoolStats();
      expect(mockGet).toHaveBeenCalledWith('/analytics/school/stats');
      expect(result).toEqual(stats);
    });
  });

  describe('getStudentEnrollmentStats', () => {
    it('should fetch student enrollment stats', async () => {
      mockGet.mockResolvedValue({ data: { total: 500, new: 50 } } as never);
      const result = await getStudentEnrollmentStats();
      expect(mockGet).toHaveBeenCalledWith('/analytics/student/enrollment-stats');
      expect(result).toEqual({ total: 500, new: 50 });
    });
  });

  // =========================================================================
  // ONBOARDING STATISTICS
  // =========================================================================

  describe('getOnboardingStats', () => {
    it('should fetch onboarding stats', async () => {
      const stats = {
        totalProfiles: 100,
        completedProfiles: 80,
        pendingVerification: 10,
        completionRate: 80,
      };
      mockGet.mockResolvedValue({ data: stats } as never);
      const result = await getOnboardingStats();
      expect(mockGet).toHaveBeenCalledWith('/analytics/onboarding/stats');
      expect(result).toEqual(stats);
    });
  });

  describe('getOnboardingProgress', () => {
    it('should fetch onboarding progress', async () => {
      mockGet.mockResolvedValue({ data: { step: 3 } } as never);
      const result = await getOnboardingProgress('u1');
      expect(mockGet).toHaveBeenCalledWith('/organization/onboarding-state');
      expect(result).toEqual({ step: 3 });
    });
  });

  describe('getRecentSignups', () => {
    it('should fetch recent signups', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'u1' }] } as never);
      const result = await getRecentSignups(7);
      expect(mockGet).toHaveBeenCalledWith('/analytics/signups/recent', { params: { days: 7 } });
      expect(result).toEqual([{ id: 'u1' }]);
    });
  });

  // =========================================================================
  // PERFORMANCE METRICS
  // =========================================================================

  describe('fetchPerformanceMetrics', () => {
    it('should fetch performance metrics', async () => {
      mockGet.mockResolvedValue({ data: [{ metric: 'lcp', value: 2.5 }] } as never);
      const result = await fetchPerformanceMetrics('t1');
      expect(mockGet).toHaveBeenCalledWith('/analytics/performance/metrics', {
        params: { tenantId: 't1' },
      });
      expect(result).toEqual([{ metric: 'lcp', value: 2.5 }]);
    });
  });

  describe('recordPerformanceMetric', () => {
    it('should return success (stub)', async () => {
      const result = await recordPerformanceMetric({
        tenant_id: 't1',
        page_route: '/',
        metric_name: 'lcp',
        value: 2.0,
      });
      expect(result).toEqual({ success: true });
    });
  });

  // =========================================================================
  // USAGE TRACKING
  // =========================================================================

  describe('fetchLatestUsageSnapshot', () => {
    it('should return null (stub)', async () => {
      const result = await fetchLatestUsageSnapshot('t1');
      expect(result).toBeNull();
    });
  });

  describe('calculateRealTimeUsage', () => {
    it('should fetch real-time usage', async () => {
      const usage = { seats_used: 50, storage_gb: 2.5 };
      mockGet.mockResolvedValue({ data: usage } as never);
      const result = await calculateRealTimeUsage('t1');
      expect(mockGet).toHaveBeenCalledWith('/analytics/usage/realtime');
      expect(result).toEqual(usage);
    });
  });

  describe('fetchCurrentUsage', () => {
    it('should delegate to calculateRealTimeUsage', async () => {
      const usage = { seats_used: 50 };
      mockGet.mockResolvedValue({ data: usage } as never);
      const result = await fetchCurrentUsage('t1');
      expect(mockGet).toHaveBeenCalledWith('/analytics/usage/realtime');
      expect(result).toEqual(usage);
    });
  });

  // =========================================================================
  // ONBOARDING STATE CRUD
  // =========================================================================

  describe('fetchOnboardingState', () => {
    it('loads the persisted state for the requested persona', async () => {
      const ownerState = { id: 'owner-state', persona: 'school_admin', current_step: 3 };
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 'end-user-state', persona: 'end_user', current_step: 1 }, ownerState],
          meta: { total: 2, limit: 25, hasMore: false, nextCursor: null },
        },
      } as never);

      const result = await fetchOnboardingState('u1', 'school_admin');

      expect(mockGet).toHaveBeenCalledWith('/onboarding/state');
      expect(result).toEqual(ownerState);
    });
  });

  describe('createOnboardingState', () => {
    it('should create onboarding state', async () => {
      const input = {
        user_id: 'u1',
        tenant_id: 't1',
        persona: 'admin',
        current_step: 0,
        total_steps: 5,
        completed_steps: [],
        skipped_steps: [],
        correlation_id: 'corr1',
        metadata: {},
        started_at: '2024-01-01',
        completed_at: null,
        last_updated_at: '2024-01-01',
      };
      const created = { id: 'obs1', ...input, created_at: '2024-01-01' };
      mockPost.mockResolvedValue({ data: created } as never);
      const result = await createOnboardingState(input);
      // Only the DTO-whitelisted fields must be posted; user_id/tenant_id and
      // the *_at timestamps are derived server-side and would trip the global
      // ValidationPipe (forbidNonWhitelisted) if forwarded.
      expect(mockPost).toHaveBeenCalledWith('/analytics/onboarding/state', {
        persona: 'admin',
        current_step: 0,
        total_steps: 5,
        completed_steps: [],
        skipped_steps: [],
        correlation_id: 'corr1',
        metadata: {},
      });
      const [, postedBody] = mockPost.mock.calls[0];
      expect(postedBody).not.toHaveProperty('user_id');
      expect(postedBody).not.toHaveProperty('tenant_id');
      expect(postedBody).not.toHaveProperty('started_at');
      expect(result).toEqual(created);
    });
  });

  describe('updateOnboardingState', () => {
    it('persists progress using the organization DTO contract', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'id1' } } as never);

      await updateOnboardingState('id1', {
        persona: 'school_admin',
        current_step: 2,
        completed_steps: [0, 1],
        skipped_steps: [1],
        metadata: { locale: 'en' },
        completed_at: null,
      });

      expect(mockPatch).toHaveBeenCalledWith('/organization/onboarding-state', {
        persona: 'school_admin',
        current_step: 2,
        completed_steps: ['0', '1'],
        skipped_steps: ['1'],
        metadata: { locale: 'en' },
      });
    });

    it('uses the dedicated completion endpoint at the final step', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'id1' } } as never);
      mockPost.mockResolvedValue({ data: { success: true } } as never);

      await updateOnboardingState('id1', {
        current_step: 5,
        completed_at: '2026-07-31T00:00:00.000Z',
      });

      expect(mockPost).toHaveBeenCalledWith('/organization/onboarding-complete');
    });
  });

  describe('getOnboardingStateViaEdgeFunction', () => {
    it('should return null (stub)', async () => {
      const result = await getOnboardingStateViaEdgeFunction('u1', 'admin');
      expect(result).toBeNull();
    });
  });

  // =========================================================================
  // SYSTEM HEALTH
  // =========================================================================

  describe('fetchSystemHealthMetrics', () => {
    it('should fetch system health metrics', async () => {
      mockGet.mockResolvedValue({ data: [{ metric_type: 'cpu', value: 45 }] } as never);
      const result = await fetchSystemHealthMetrics('t1');
      expect(mockGet).toHaveBeenCalledWith('/analytics/system/health', {
        params: { tenantId: 't1' },
      });
      expect(result).toEqual([{ metric_type: 'cpu', value: 45 }]);
    });
  });

  // =========================================================================
  // VALIDATION RULES
  // =========================================================================

  describe('fetchValidationRules', () => {
    it('should fetch validation rules', async () => {
      const rules = { phone_format: { type: 'regex', format: '+254XXXXXXXXX', label: 'Phone' } };
      mockGet.mockResolvedValue({ data: rules } as never);
      const result = await fetchValidationRules();
      expect(mockGet).toHaveBeenCalledWith('/analytics/validation-rules');
      expect(result).toEqual(rules);
    });
  });

  describe('updateValidationRules', () => {
    it('should PUT validation rules and not send tenantId', async () => {
      const rules = { phone_format: { type: 'regex', format: '+254XXXXXXXXX', label: 'Phone' } };
      mockPut.mockResolvedValue({ data: rules } as never);
      const result = await updateValidationRules(rules, 't1');
      expect(mockPut).toHaveBeenCalledWith('/analytics/validation-rules', rules);
      expect(mockPost).not.toHaveBeenCalled();
      expect(result).toEqual(rules);
    });
  });

  // =========================================================================
  // NETWORK ANALYTICS
  // =========================================================================

  describe('fetchNetworkAnalytics', () => {
    it('should fetch network analytics', async () => {
      const analytics = {
        total_institutions: 5,
        total_students: 500,
        total_active_invoices: 100,
        total_revenue_month: '50000.00',
        avg_attendance_rate: 90,
        institutions: [],
      };
      mockGet.mockResolvedValue({ data: analytics } as never);
      const result = await fetchNetworkAnalytics('org1');
      expect(mockGet).toHaveBeenCalledWith('/analytics/network/analytics', {
        params: { organizationId: 'org1' },
      });
      expect(result).toEqual(analytics);
    });

    it('rejects numeric network revenue from the wire', async () => {
      mockGet.mockResolvedValue({
        data: { total_revenue_month: 9007199254740992 },
      } as never);

      await expect(fetchNetworkAnalytics('org1')).rejects.toThrow(
        'Invalid network analytics revenue response',
      );
    });
  });

  describe('fetchUserOrganizations', () => {
    it('should fetch user organizations', async () => {
      mockGet.mockResolvedValue({
        data: [{ id: 'org1', name: 'Org One' }],
        meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
      } as never);
      const result = await fetchUserOrganizations('u1');
      expect(mockGet).toHaveBeenCalledWith('/owner/directory-pages/organizations', {
        params: { limit: 100 },
      });
      expect(result).toEqual([
        {
          id: 'org1',
          role: 'owner',
          organization_id: 'org1',
          organizations: { id: 'org1', name: 'Org One' },
        },
      ]);
    });
  });

  describe('fetchOrganizationTenants', () => {
    it('should fetch organization tenants', async () => {
      mockGet.mockResolvedValue({
        data: [{ id: 't1', name: 'School One', level: 'primary' }],
        meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
      } as never);
      const result = await fetchOrganizationTenants('org1');
      expect(mockGet).toHaveBeenCalledWith('/owner/directory-pages/organizations/org1/schools', {
        params: { limit: 100 },
      });
      expect(result).toEqual([
        {
          id: 't1',
          name: 'School One',
          institution_level: 'primary',
          plan_instances: [{ status: 'active' }],
        },
      ]);
    });

    it('keeps schools 21 and 101 reachable through the continuation cursor', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: [{ id: 'school-1', name: 'School 1' }],
          meta: { total: 101, limit: 100, hasMore: true, nextCursor: 'school-page-2' },
        } as never)
        .mockResolvedValueOnce({
          data: [{ id: 'school-101', name: 'School 101' }],
          meta: { total: 101, limit: 100, hasMore: false, nextCursor: null },
        } as never);

      const result = await fetchOrganizationTenants('org1');

      expect(result.map((school) => school.id)).toEqual(['school-1', 'school-101']);
      expect(mockGet).toHaveBeenNthCalledWith(
        2,
        '/owner/directory-pages/organizations/org1/schools',
        { params: { limit: 100, after: 'school-page-2' } }
      );
    });
  });

  describe('fetchUserRoles', () => {
    // One session-scoped read per principal: each test starts a new session.
    beforeEach(() => resetSessionRoles());

    function rolesFetch(body: unknown) {
      const spy = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => body,
      });
      vi.stubGlobal('fetch', spy);
      return spy;
    }

    it('should fetch user roles', async () => {
      const spy = rolesFetch({ data: { roles: ['admin', 'teacher'] } });
      const result = await fetchUserRoles('u1');
      expect(spy).toHaveBeenCalledWith(
        '/api/v1/auth/roles',
        expect.objectContaining({ credentials: 'include' }),
      );
      expect(result).toEqual(['admin', 'teacher']);
      vi.unstubAllGlobals();
    });

    it('should return empty array when roles is undefined', async () => {
      rolesFetch({ data: {} });
      const result = await fetchUserRoles();
      expect(result).toEqual([]);
      vi.unstubAllGlobals();
    });
  });

  describe('fetchIncompleteOnboardingState', () => {
    it('should fetch incomplete onboarding state', async () => {
      mockGet.mockResolvedValue({ data: { current_step: 2 } } as never);
      const result = await fetchIncompleteOnboardingState('u1');
      expect(mockGet).toHaveBeenCalledWith('/analytics/onboarding/incomplete');
      expect(result).toEqual({ current_step: 2 });
    });

    it('should return null on error', async () => {
      mockGet.mockRejectedValue(new Error('404'));
      const result = await fetchIncompleteOnboardingState('u1');
      expect(result).toBeNull();
    });
  });

  describe('fetchCompletedOnboardingState', () => {
    it('should return true when completed', async () => {
      mockGet.mockResolvedValue({ data: { completed_at: '2024-01-01' } } as never);
      const result = await fetchCompletedOnboardingState('u1', 't1');
      expect(mockGet).toHaveBeenCalledWith('/organization/onboarding-state');
      expect(result).toBe(true);
    });

    it('should return false when not completed', async () => {
      mockGet.mockResolvedValue({ data: { completed_at: null } } as never);
      const result = await fetchCompletedOnboardingState();
      expect(result).toBe(false);
    });

    it('should return false on error', async () => {
      mockGet.mockRejectedValue(new Error('Server error'));
      const result = await fetchCompletedOnboardingState();
      expect(result).toBe(false);
    });
  });

  // =========================================================================
  // ACCESSIBILITY
  // =========================================================================

  describe('fetchAccessibilityPreferences', () => {
    it('should fetch accessibility preferences', async () => {
      const prefs = {
        high_contrast: true,
        reduce_motion: false,
        large_text: false,
        screen_reader_optimized: false,
      };
      mockGet.mockResolvedValue({ data: prefs } as never);
      const result = await fetchAccessibilityPreferences();
      expect(mockGet).toHaveBeenCalledWith('/users/accessibility');
      expect(result).toEqual(prefs);
    });

    it('propagates errors instead of fabricating default preferences', async () => {
      mockGet.mockRejectedValue(new Error('Not found'));
      await expect(fetchAccessibilityPreferences()).rejects.toThrow('Not found');
    });
  });

  describe('upsertAccessibilityPreferences', () => {
    it('should upsert accessibility preferences', async () => {
      const prefs = { high_contrast: true };
      const saved = {
        ...prefs,
        reduce_motion: false,
        large_text: false,
        screen_reader_optimized: false,
      };
      mockPost.mockResolvedValue({ data: saved } as never);
      const result = await upsertAccessibilityPreferences(prefs);
      expect(mockPost).toHaveBeenCalledWith('/users/accessibility', prefs);
      expect(result).toEqual(saved);
    });
  });

  // =========================================================================
  // PREDICTIVE ANALYTICS
  // =========================================================================

  describe('fetchStudentRiskScores', () => {
    it('should fetch risk scores with filters', async () => {
      mockGet.mockResolvedValue({ data: [{ student_id: 's1', risk_score: 75 }] } as never);
      const result = await fetchStudentRiskScores({ classId: 'c1' });
      expect(mockGet).toHaveBeenCalledWith('/analytics/risk/scores', { params: { classId: 'c1' } });
      expect(result).toHaveLength(1);
    });
  });

  describe('fetchStudentRiskScore', () => {
    it('should fetch single student risk score', async () => {
      mockGet.mockResolvedValue({ data: { student_id: 's1', risk_score: 30 } } as never);
      const result = await fetchStudentRiskScore('s1');
      expect(mockGet).toHaveBeenCalledWith('/analytics/risk/scores/s1');
      expect(result).toEqual({ student_id: 's1', risk_score: 30 });
    });

    it('should return null on error', async () => {
      mockGet.mockRejectedValue(new Error('Not found'));
      const result = await fetchStudentRiskScore('s1');
      expect(result).toBeNull();
    });
  });

  describe('calculateRiskScore', () => {
    it('should calculate risk score for student', async () => {
      mockPost.mockResolvedValue({ data: { student_id: 's1', risk_score: 65 } } as never);
      const result = await calculateRiskScore('s1');
      expect(mockPost).toHaveBeenCalledWith('/analytics/risk/calculate/s1');
      expect(result.risk_score).toBe(65);
    });
  });

  describe('bulkCalculateRiskScores', () => {
    it('should bulk calculate risk scores', async () => {
      mockPost.mockResolvedValue({ data: [{ student_id: 's1' }, { student_id: 's2' }] } as never);
      const result = await bulkCalculateRiskScores(['s1', 's2']);
      expect(mockPost).toHaveBeenCalledWith('/analytics/risk/calculate-bulk', {
        studentIds: ['s1', 's2'],
      });
      expect(result).toHaveLength(2);
    });
  });

  describe('fetchRiskAlerts', () => {
    it('should fetch alert cues by cue state, never by severity (FR-007)', async () => {
      mockGet.mockResolvedValue({ data: [{ alertId: 'a1', state: 'SUGGESTED' }] } as never);
      const result = await fetchRiskAlerts({ state: 'SUGGESTED' });
      expect(mockGet).toHaveBeenCalledWith('/analytics/risk/alerts', {
        params: { state: 'SUGGESTED' },
      });
      expect(result).toHaveLength(1);
    });
  });

  describe('acknowledgeRiskAlert', () => {
    it('should acknowledge risk alert', async () => {
      mockPost.mockResolvedValue({} as never);
      await acknowledgeRiskAlert('a1');
      expect(mockPost).toHaveBeenCalledWith('/analytics/risk/alerts/a1/acknowledge');
    });
  });

  describe('resolveRiskAlert', () => {
    it('should resolve risk alert with resolution', async () => {
      mockPost.mockResolvedValue({} as never);
      await resolveRiskAlert('a1', 'Issue resolved');
      expect(mockPost).toHaveBeenCalledWith('/analytics/risk/alerts/a1/resolve', {
        resolution: 'Issue resolved',
      });
    });
  });

  describe('dismissRiskAlert', () => {
    it('should dismiss risk alert with reason', async () => {
      mockPost.mockResolvedValue({} as never);
      await dismissRiskAlert('a1', 'False positive');
      expect(mockPost).toHaveBeenCalledWith('/analytics/risk/alerts/a1/dismiss', {
        reason: 'False positive',
      });
    });
  });

  describe('fetchStudentGradeTrends', () => {
    it('should fetch grade trends with default periods', async () => {
      mockGet.mockResolvedValue({ data: [{ period: 'T1', average_grade: 75 }] } as never);
      const result = await fetchStudentGradeTrends('s1');
      expect(mockGet).toHaveBeenCalledWith('/analytics/grades/trends/s1', {
        params: { periods: 6 },
      });
      expect(result).toHaveLength(1);
    });

    it('should accept custom periods', async () => {
      mockGet.mockResolvedValue({ data: [] } as never);
      await fetchStudentGradeTrends('s1', 3);
      expect(mockGet).toHaveBeenCalledWith('/analytics/grades/trends/s1', {
        params: { periods: 3 },
      });
    });
  });

  describe('fetchAttendancePatterns', () => {
    it('should fetch attendance patterns', async () => {
      mockGet.mockResolvedValue({ data: { student_id: 's1', pattern_type: 'regular' } } as never);
      const result = await fetchAttendancePatterns('s1');
      expect(mockGet).toHaveBeenCalledWith('/analytics/attendance/patterns/s1');
      expect(result).toEqual({ student_id: 's1', pattern_type: 'regular' });
    });

    it('should return null on error', async () => {
      mockGet.mockRejectedValue(new Error('Not found'));
      const result = await fetchAttendancePatterns('s1');
      expect(result).toBeNull();
    });
  });

  describe('detectAttendancePatterns', () => {
    it('should detect attendance patterns', async () => {
      mockPost.mockResolvedValue({
        data: { student_id: 's1', pattern_type: 'irregular' },
      } as never);
      const result = await detectAttendancePatterns('s1');
      expect(mockPost).toHaveBeenCalledWith('/analytics/attendance/detect-patterns/s1');
      expect(result.pattern_type).toBe('irregular');
    });
  });

  describe('fetchRiskDashboardStats', () => {
    it('should fetch risk dashboard stats', async () => {
      const stats = {
        total_students: 100,
        at_risk_count: 10,
        high_risk_count: 3,
        critical_risk_count: 1,
        avg_risk_score: 25,
        pending_alerts: 5,
      };
      mockGet.mockResolvedValue({ data: stats } as never);
      const result = await fetchRiskDashboardStats();
      expect(mockGet).toHaveBeenCalledWith('/analytics/risk/dashboard-stats');
      expect(result).toEqual(stats);
    });
  });

  // =========================================================================
  // ADVANCED ANALYTICS
  // =========================================================================

  describe('fetchAdvancedAnalytics', () => {
    it('should fetch advanced analytics', async () => {
      const adv = {
        enrollment_trends: [],
        revenue_trends: [{ month: '2026-01', revenue: '9007199254740993.01' }],
        performance_metrics: { avg_attendance: 90, avg_grade: 75, collection_rate: 80 },
        top_performers: [],
      };
      mockGet.mockResolvedValue({ data: adv } as never);
      const result = await fetchAdvancedAnalytics();
      expect(mockGet).toHaveBeenCalledWith('/analytics/advanced/overview');
      expect(result).toEqual(adv);
    });

    it('rejects numeric advanced-analytics revenue', async () => {
      mockGet.mockResolvedValue({
        data: {
          enrollment_trends: [],
          revenue_trends: [{ month: '2026-01', revenue: 9007199254740992 }],
          performance_metrics: {
            avg_attendance: 90,
            avg_grade: 75,
            collection_rate: 80,
          },
          top_performers: [],
        },
      } as never);

      await expect(fetchAdvancedAnalytics()).rejects.toThrow(
        'Invalid advanced analytics revenue at index 0',
      );
    });
  });

  // =========================================================================
  // DASHBOARD ANALYTICS
  // =========================================================================

  describe('fetchDashboardOverview', () => {
    it('maps dashboard stats into the overview shape', async () => {
      mockGet.mockResolvedValue({
        data: {
          totalStudents: 100,
          totalStaff: 20,
          totalClasses: 10,
          attendanceRate: 92,
          collectionRate: 80,
          pendingInvites: 5,
        },
      } as never);
      const result = await fetchDashboardOverview();
      expect(mockGet).toHaveBeenCalledWith('/analytics/dashboard/stats');
      expect(result.total_students).toBe(100);
      expect(result.collection_rate).toBe(80);
      expect(result.pending_enrollments).toBe(5);
      expect(result.recent_activity).toEqual([]);
      expect(result.attendance_rate).toBe(92);
    });

    it('keeps a withheld (null) attendanceRate null, never 0 (INV-TENANCY-020)', async () => {
      mockGet.mockResolvedValue({ data: { totalStudents: 3, attendanceRate: null } } as never);
      const result = await fetchDashboardOverview();
      expect(result.attendance_rate).toBeNull();
    });
  });

  describe('fetchRecentAlerts', () => {
    it('should fetch recent alerts with default limit', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'a1', type: 'warning' }] } as never);
      const result = await fetchRecentAlerts();
      expect(mockGet).toHaveBeenCalledWith('/analytics/alerts/recent', { params: { limit: 10 } });
      expect(result).toHaveLength(1);
    });

    it('should accept custom limit', async () => {
      mockGet.mockResolvedValue({ data: [] } as never);
      await fetchRecentAlerts(5);
      expect(mockGet).toHaveBeenCalledWith('/analytics/alerts/recent', { params: { limit: 5 } });
    });
  });

  describe('fetchPolicyTemplates', () => {
    it('should fetch policy templates with category', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'pt1', name: 'Attendance' }] } as never);
      const result = await fetchPolicyTemplates('attendance');
      expect(mockGet).toHaveBeenCalledWith('/analytics/policy-templates', {
        params: { category: 'attendance' },
      });
      expect(result).toHaveLength(1);
    });

    it('should fetch all templates without category', async () => {
      mockGet.mockResolvedValue({ data: [] } as never);
      await fetchPolicyTemplates();
      expect(mockGet).toHaveBeenCalledWith('/analytics/policy-templates', { params: undefined });
    });
  });

  // =========================================================================
  // ANALYTICS OVERVIEW
  // =========================================================================

  describe('fetchAnalyticsOverview', () => {
    it('uses the canonical advanced overview including its measured GPA', async () => {
      mockGet.mockResolvedValue({
        data: {
          overview: {
            totalStudents: 100,
            attendanceRate: 92,
            averageGPA: 3.42,
            collectionRate: 85,
          },
        },
      } as never);
      const result = await fetchAnalyticsOverview();
      expect(mockGet).toHaveBeenCalledWith('/analytics/advanced/overview');
      expect(result.totalStudents).toBe(100);
      expect(result.attendanceRate).toBe(92);
      expect(result.averageGPA).toBe(3.42);
      expect(result.collectionRate).toBe(85);
      expect(result.changeStudents).toBe('—');
    });
  });

  // =========================================================================
  // CHART DATA HELPERS
  // =========================================================================

  describe('fetchStudentPerformanceChartData', () => {
    it('should fetch student performance chart data with params', async () => {
      mockGet.mockResolvedValue({ data: [{ x: 'Jan', y: 80 }] } as never);
      const result = await fetchStudentPerformanceChartData({ classId: 'c1', subjectId: 's1' });
      expect(mockGet).toHaveBeenCalledWith('/analytics/charts/student-performance', {
        params: { classId: 'c1', subjectId: 's1' },
      });
      expect(result).toHaveLength(1);
    });
  });

  describe('fetchFinancialChartData', () => {
    it('should fetch financial chart data', async () => {
      mockGet.mockResolvedValue({
        data: [{
          month: 'Jan',
          invoiced: '5000.00',
          collected: '4000.00',
          outstanding: '1000.00',
        }],
      } as never);
      const result = await fetchFinancialChartData();
      expect(mockGet).toHaveBeenCalledWith('/analytics/finance/trends');
      expect(result).toHaveLength(1);
      expect(result[0].collected).toBe('4000.00');
    });

    it('rejects a JSON-number amount from the financial trends wire', async () => {
      mockGet.mockResolvedValue({
        data: [{
          month: 'Jan',
          invoiced: '5000.00',
          collected: 4000,
          outstanding: '1000.00',
        }],
      } as never);

      await expect(fetchFinancialChartData()).rejects.toThrow(
        'Invalid financial trend collected at index 0',
      );
    });
  });

  describe('fetchEnrollmentChartData', () => {
    it('should fetch enrollment chart data', async () => {
      mockGet.mockResolvedValue({ data: [{ year: '2024', count: 500 }] } as never);
      const result = await fetchEnrollmentChartData();
      expect(mockGet).toHaveBeenCalledWith('/analytics/charts/enrollment');
      expect(result).toHaveLength(1);
    });
  });
});
