/**
 * Tests for owner.ts API service layer
 *
 * Mocks backendApi and tests each exported function.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import { backendApi } from '@/lib/api/backendApi';
import {
  fetchOwnerContext,
  fetchOwnerOrganization,
  fetchOrganizationById,
  fetchOrganizationSchools,
  fetchOwnerOrgViaRoles,
  fetchNetworkStats,
  fetchNetworkSubscription,
  fetchNetworkMetrics,
  fetchSchoolsDirectoryList,
  fetchSchoolsListWithStats,
  fetchSchoolById,
  fetchDashboardSchools,
  fetchDashboardMetrics,
  fetchSchoolComparison,
  fetchAggregatedReport,
  fetchSharedResources,
  fetchSchoolsWithPrincipals,
  fetchAvailablePrincipals,
  assignPrincipal,
  invitePrincipal,
  createSchool,
  updateSchool,
  deleteSchool,
  suspendSchool,
  fetchNetworkDashboardStats,
  fetchOwnerInstitutions,
  createInstitution,
  fetchLatestUsageSnapshot,
  fetchUsageHistory,
  fetchUsageMetrics,
  fetchTenantPlanCode,
  fetchActivePlanInstances,
  fetchAllPlanInstances,
  generateOverageInvoice,
  generatePlanInvoice,
  fetchPlanTemplates,
  updatePlanTemplate,
  duplicatePlanTemplate,
  archivePlanTemplate,
  fetchOwnerAuditLogs,
  fetchUpgradeRequests,
  reviewUpgradeRequest,
  fetchEligiblePrincipals,
  requestPrincipalTransfer,
} from '@/lib/api/owner';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);
const mockPatch = vi.mocked(backendApi.patch);
const mockDelete = vi.mocked(backendApi.delete);

describe('Owner API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================================================================
  // OWNER CONTEXT
  // ============================================================================

  describe('fetchOwnerContext', () => {
    it('should get owner context', async () => {
      const ctx = {
        organization_id: 'o1',
        organization_name: 'Org',
        tenant_id: 't1',
        school_id: null,
      };
      mockGet.mockResolvedValue({ data: ctx });
      const res = await fetchOwnerContext();
      expect(mockGet).toHaveBeenCalledWith('/owner/context');
      expect(res).toEqual(ctx);
    });

    it('propagates a context read failure instead of reporting missing context (INV-TRUTH-001)', async () => {
      const failure = new Error('fail');
      mockGet.mockRejectedValue(failure);
      await expect(fetchOwnerContext()).rejects.toBe(failure);
    });
  });

  // ============================================================================
  // ORGANIZATION
  // ============================================================================

  describe('fetchOwnerOrganization', () => {
    it('should return first organization', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'o1', name: 'Org' }] });
      const res = await fetchOwnerOrganization();
      expect(mockGet).toHaveBeenCalledWith('/owner/organizations');
      expect(res?.id).toBe('o1');
    });

    it('should return null when empty', async () => {
      mockGet.mockResolvedValue({ data: [] });
      const res = await fetchOwnerOrganization();
      expect(res).toBeNull();
    });
  });

  describe('fetchOrganizationById', () => {
    it('should get organization by ID', async () => {
      mockGet.mockResolvedValue({ data: { id: 'o1' } });
      const res = await fetchOrganizationById('o1');
      expect(mockGet).toHaveBeenCalledWith('/owner/organizations/o1');
      expect(res.id).toBe('o1');
    });
  });

  describe('fetchOrganizationSchools', () => {
    it('should get schools for org', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 's1' }] });
      const res = await fetchOrganizationSchools('o1');
      expect(mockGet).toHaveBeenCalledWith('/owner/organizations/o1/schools');
      expect(res).toEqual([{ id: 's1' }]);
    });
  });

  describe('fetchOwnerOrgViaRoles', () => {
    it('should return formatted org', async () => {
      mockGet.mockResolvedValue({
        data: [
          {
            id: 'o1',
            name: 'Org',
            tenant_id: 't1',
            slug: null,
            description: null,
            logo_url: null,
            created_at: '',
            updated_at: '',
          },
        ],
      });
      const res = await fetchOwnerOrgViaRoles();
      expect(res).toEqual({ school_id: null, organizations: { name: 'Org' } });
    });

    it('should return null if no org', async () => {
      mockGet.mockResolvedValue({ data: [] });
      const res = await fetchOwnerOrgViaRoles();
      expect(res).toBeNull();
    });
  });

  // ============================================================================
  // NETWORK STATS
  // ============================================================================

  describe('fetchNetworkStats', () => {
    it('should get network stats', async () => {
      const stats = { totalSchools: 5, totalStudents: 500, totalStaff: 50 };
      mockGet.mockResolvedValue({ data: stats });
      const res = await fetchNetworkStats();
      expect(mockGet).toHaveBeenCalledWith('/owner/network/stats');
      expect(res).toEqual(stats);
    });
  });

  describe('fetchNetworkSubscription', () => {
    it('should get subscription', async () => {
      mockGet.mockResolvedValue({ data: { current_period_end: '2026-12-31' } });
      const res = await fetchNetworkSubscription();
      expect(mockGet).toHaveBeenCalledWith('/owner/network/subscription');
      expect(res?.current_period_end).toBe('2026-12-31');
    });
  });

  describe('fetchNetworkMetrics', () => {
    it('should get metrics with date range', async () => {
      const metrics = {
        attendance_rate: 95,
        collection_rate: 80,
        total_revenue: '100000.00',
        total_invoiced: '120000.00',
        currency: 'KES',
      };
      mockGet.mockResolvedValue({ data: metrics });
      const res = await fetchNetworkMetrics({
        start: '2026-01-01',
        end: '2026-03-31',
      });
      expect(mockGet).toHaveBeenCalledWith('/owner/network/metrics', {
        params: { start: '2026-01-01', end: '2026-03-31' },
      });
      expect(res).toEqual(metrics);
    });
  });

  // ============================================================================
  // SCHOOLS DIRECTORY
  // ============================================================================

  describe('fetchSchoolsDirectoryList', () => {
    it('merges raw school rows with dashboard stats', async () => {
      mockGet.mockImplementation((url: string) => {
        if (url === '/owner/schools') {
          return Promise.resolve({
            data: [
              {
                id: 's1',
                name: 'A',
                type: 'primary',
                is_active: false,
                principal_id: 'p1',
                address: 'x',
              },
            ],
          });
        }
        return Promise.resolve({
          data: [
            {
              id: 's1',
              name: 'A',
              principal_name: 'Jane',
              student_count: 5,
              staff_count: 2,
              status: 'inactive',
            },
          ],
        });
      });
      const res = await fetchSchoolsDirectoryList('test');
      expect(mockGet).toHaveBeenCalledWith('/owner/schools', {
        params: { search: 'test' },
      });
      expect(mockGet).toHaveBeenCalledWith('/owner/dashboard/schools', {
        params: { search: 'test' },
      });
      expect(res[0]).toMatchObject({
        id: 's1',
        school_type: 'primary',
        status: 'suspended',
        principal_name: 'Jane',
        principal_id: 'p1',
        student_count: 5,
        staff_count: 2,
      });
    });

    it('falls back to is_active when a school has no dashboard stats', async () => {
      mockGet.mockImplementation((url: string) => {
        if (url === '/owner/schools') {
          return Promise.resolve({
            data: [{ id: 's9', name: 'Z', type: 'tvet', is_active: true }],
          });
        }
        return Promise.resolve({ data: [] });
      });
      const res = await fetchSchoolsDirectoryList();
      expect(res[0]).toMatchObject({
        id: 's9',
        school_type: 'tvet',
        status: 'active',
        principal_name: null,
        student_count: 0,
        staff_count: 0,
      });
    });
  });

  describe('fetchSchoolsListWithStats', () => {
    it('uses only server-scoped raw rows and stats for a selected organization', async () => {
      mockGet.mockImplementation((url: string) => {
        if (url === '/owner/organizations/o1/schools') {
          return Promise.resolve({
            data: [{ id: 's1', name: 'Query Academy' }],
          });
        }
        if (url === '/owner/dashboard/schools') {
          return Promise.resolve({
            data: [
              { id: 's1', student_count: 9, staff_count: 2, status: 'active' },
            ],
          });
        }
        return Promise.reject(new Error(`unexpected unscoped read: ${url}`));
      });

      const schools = await fetchSchoolsListWithStats('o1', 'query');
      expect(mockGet).toHaveBeenCalledWith('/owner/organizations/o1/schools');
      expect(mockGet).toHaveBeenCalledWith('/owner/dashboard/schools', {
        params: { search: 'query', organizationId: 'o1' },
      });
      expect(mockGet).not.toHaveBeenCalledWith(
        '/owner/schools',
        expect.anything(),
      );
      expect(schools).toEqual([
        expect.objectContaining({ id: 's1', student_count: 9, staff_count: 2 }),
      ]);
    });
  });

  describe('fetchSchoolById', () => {
    it('should get school by ID', async () => {
      mockGet.mockResolvedValue({ data: { id: 's1', name: 'School' } });
      const res = await fetchSchoolById('s1');
      expect(mockGet).toHaveBeenCalledWith('/owner/schools/s1');
      expect(res.name).toBe('School');
    });
  });

  // ============================================================================
  // DASHBOARD
  // ============================================================================

  describe('fetchDashboardSchools', () => {
    it('should get dashboard schools', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 's1' }] });
      const res = await fetchDashboardSchools('test');
      expect(mockGet).toHaveBeenCalledWith('/owner/dashboard/schools', {
        params: { search: 'test' },
      });
      expect(res).toEqual([{ id: 's1' }]);
    });

    it('propagates a school read failure instead of reporting an empty network (INV-TRUTH-001)', async () => {
      const failure = new Error('fail');
      mockGet.mockRejectedValue(failure);
      await expect(fetchDashboardSchools()).rejects.toBe(failure);
    });
  });

  describe('fetchDashboardMetrics', () => {
    it('should get dashboard metrics', async () => {
      mockGet.mockResolvedValue({
        data: { recentEnrollments: 10, collectionRates: [] },
      });
      const res = await fetchDashboardMetrics();
      expect(mockGet).toHaveBeenCalledWith('/owner/dashboard/metrics');
      expect(res?.recentEnrollments).toBe(10);
    });

    it('propagates a metrics failure instead of reporting no metrics (INV-TRUTH-001)', async () => {
      const failure = new Error('fail');
      mockGet.mockRejectedValue(failure);
      await expect(fetchDashboardMetrics()).rejects.toBe(failure);
    });
  });

  // ============================================================================
  // ANALYTICS
  // ============================================================================

  describe('fetchSchoolComparison', () => {
    it('should get school comparison data', async () => {
      mockGet.mockResolvedValue({ data: [{ school_id: 's1' }] });
      const res = await fetchSchoolComparison({
        start: '2026-01-01',
        end: '2026-03-31',
      });
      expect(mockGet).toHaveBeenCalledWith(
        '/owner/analytics/school-comparison',
        {
          params: { start: '2026-01-01', end: '2026-03-31' },
        },
      );
      // Metrics the endpoint never computes arrive as null ("not measured"),
      // never as a zero that would read as a measured figure (INV-TRUTH-002).
      expect(res).toEqual([
        {
          school_id: 's1',
          school_name: '',
          student_count: 0,
          staff_count: 0,
          total_revenue: null,
          currency: null,
          collection_rate: null,
          attendance_rate: null,
          avg_gpa: null,
          active_plan: null,
        },
      ]);
    });
  });

  describe('fetchAggregatedReport', () => {
    it('should get aggregated report', async () => {
      const report = {
        total_schools: 5,
        total_students: 500,
        total_staff: 50,
        total_revenue: '100000.00',
        avg_collection_rate: 80,
        avg_attendance_rate: 95,
        avg_gpa: 3.5,
        enrollment_trend: [],
        revenue_trend: [],
        measured_metrics: ['avg_attendance_rate', 'avg_gpa'],
      };
      mockGet.mockResolvedValue({ data: report });
      const res = await fetchAggregatedReport({
        start: '2026-01-01',
        end: '2026-03-31',
      });
      expect(res.total_schools).toBe(5);
      expect(res.avg_attendance_rate).toBe(95);
      expect(res.avg_gpa).toBe(3.5);
    });

    it('should fallback on error', async () => {
      mockGet
        .mockRejectedValueOnce(new Error('fail'))
        .mockResolvedValueOnce({
          data: {
            attendance_rate: 90,
            collection_rate: 75,
            total_revenue: '50000.00',
            total_invoiced: '60000.00',
          },
        })
        .mockResolvedValueOnce({
          data: { totalSchools: 3, totalStudents: 300, totalStaff: 30 },
        });
      const res = await fetchAggregatedReport({
        start: '2026-01-01',
        end: '2026-03-31',
      });
      expect(res.total_schools).toBe(3);
      expect(res.total_revenue).toBe('50000.00');
    });
  });

  describe('fetchSharedResources', () => {
    it('should get shared resources', async () => {
      mockGet.mockResolvedValue({ data: [] });
      const res = await fetchSharedResources();
      expect(mockGet).toHaveBeenCalledWith('/owner/shared-resources');
      expect(res).toEqual([]);
    });
  });

  // ============================================================================
  // PRINCIPAL ASSIGNMENT
  // ============================================================================

  describe('fetchSchoolsWithPrincipals', () => {
    it('should get schools with principals', async () => {
      mockGet.mockResolvedValue({
        data: [{ id: 's1', principal_name: 'John' }],
      });
      const res = await fetchSchoolsWithPrincipals();
      expect(mockGet).toHaveBeenCalledWith('/owner/schools/with-principals');
      expect(res[0].principal_name).toBe('John');
    });

    it('propagates a principal read failure instead of reporting no assignments (INV-TRUTH-001)', async () => {
      const failure = new Error('fail');
      mockGet.mockRejectedValue(failure);
      await expect(fetchSchoolsWithPrincipals()).rejects.toBe(failure);
    });
  });

  describe('fetchAvailablePrincipals', () => {
    it('should get available principals', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'p1' }] });
      const res = await fetchAvailablePrincipals('o1');
      expect(mockGet).toHaveBeenCalledWith(
        '/owner/organizations/o1/available-principals',
      );
      expect(res).toEqual([{ id: 'p1' }]);
    });
  });

  describe('assignPrincipal', () => {
    it('should assign principal', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await assignPrincipal('s1', 'u1');
      expect(mockPost).toHaveBeenCalledWith(
        '/owner/schools/s1/assign-principal',
        { userId: 'u1' },
      );
    });
  });

  describe('invitePrincipal', () => {
    it('should invite principal', async () => {
      const receipt = {
        success: true,
        schoolId: 's1',
        principalId: 'u1',
        staffId: 'staff-1',
        invitationStatus: 'completed' as const,
      };
      mockPost.mockResolvedValue({ data: receipt });
      await expect(
        invitePrincipal('s1', 'test@example.com', 'John'),
      ).resolves.toEqual(receipt);
      expect(mockPost).toHaveBeenCalledWith(
        '/owner/schools/s1/invite-principal',
        {
          email: 'test@example.com',
          name: 'John',
        },
      );
    });
  });

  // ============================================================================
  // SCHOOL CRUD
  // ============================================================================

  describe('createSchool', () => {
    it('maps school_type to the CreateSchoolDto `type` field and drops blanks', async () => {
      mockPost.mockResolvedValue({ data: { school_id: 's1' } });
      const data = {
        name: 'New School',
        address: '123 Main',
        phone: '555-0000',
        email: 'school@test.com',
        school_type: 'secondary',
      };
      const res = await createSchool('o1', data);
      expect(mockPost).toHaveBeenCalledWith(
        '/organization/schools',
        {
          display_name: 'New School', group_root_id: 'o1', intent_id: expect.any(String),
          address: '123 Main',
          phone: '555-0000',
          email: 'school@test.com',
          school_type: 'secondary',
        },
        { headers: { 'Idempotency-Key': expect.any(String) } },
      );
      expect(res.id).toBe('s1');
    });

    it('omits empty optional fields (no empty email fails @IsEmail)', async () => {
      mockPost.mockResolvedValue({ data: { id: 's2' } });
      await createSchool('o1', {
        name: 'Bare',
        address: '',
        phone: '',
        email: '',
        school_type: '',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/organization/schools',
        { display_name: 'Bare', group_root_id: 'o1', school_type: 'k12', intent_id: expect.any(String) },
        { headers: { 'Idempotency-Key': expect.any(String) } },
      );
    });

    it('sends extended school geography with a durable idempotency key', async () => {
      mockPost.mockResolvedValue({ data: { id: 's3' } });
      await createSchool(
        'o1',
        {
          name: 'Lagos Academy',
          address: 'Ikeja',
          phone: '',
          email: '',
          school_type: 'secondary',
          level: 'secondary',
          city: 'Lagos',
          country: 'NG',
        },
        'group-school-key',
      );
      expect(mockPost).toHaveBeenCalledWith(
        '/organization/schools',
        {
          display_name: 'Lagos Academy', group_root_id: 'o1', intent_id: 'group-school-key',
          address: 'Ikeja',
          school_type: 'secondary',
          institution_level: 'secondary',
          city: 'Lagos',
          country: 'NG',
        },
        { headers: { 'Idempotency-Key': 'group-school-key' } },
      );
    });

    it('reconciles an ambiguous create using the exact original request body', async () => {
      const ambiguous = Object.assign(new Error('timeout'), {
        isAxiosError: true,
      });
      mockPost
        .mockRejectedValueOnce(ambiguous)
        .mockResolvedValueOnce({
          data: { status: 'completed', school_id: 'recovered-school' },
        });

      await expect(
        createSchool(
          'o1',
          {
            name: 'Recovered School',
            address: '',
            phone: '',
            email: '',
            school_type: 'secondary',
          },
          'resumed-school-key',
        ),
      ).resolves.toEqual({ id: 'recovered-school' });
      expect(mockPost).toHaveBeenNthCalledWith(
        2,
        '/organization/schools',
        { display_name: 'Recovered School', school_type: 'secondary', group_root_id: 'o1', intent_id: 'resumed-school-key' },
        { headers: { 'Idempotency-Key': 'resumed-school-key' } },
      );
    });
  });

  describe('updateSchool', () => {
    it('should update school', async () => {
      mockPatch.mockResolvedValue({ data: { id: 's1', name: 'Updated' } });
      mockGet.mockResolvedValueOnce({ data: { id: 's1', organization_id: 'leaf', name: 'Old' } });
      mockPost.mockResolvedValueOnce({ data: {} });
      const res = await updateSchool('s1', { name: 'Updated' });
      expect(mockPost).toHaveBeenCalledWith('/organization/schools/leaf/name-versions', { display_name: 'Updated', base_version: 0, intent_id: expect.any(String) }, expect.any(Object));
      expect(res.name).toBe('Updated');
    });

    it('maps school_type to `type` on update', async () => {
      mockPatch.mockResolvedValue({ data: { id: 's1' } });
      await updateSchool('s1', { school_type: 'primary' });
      expect(mockPatch).toHaveBeenCalledWith('/owner/schools/s1', {
        type: 'primary',
      });
    });
  });

  describe('deleteSchool', () => {
    it('should delete school', async () => {
      mockDelete.mockResolvedValue({ data: undefined });
      mockGet.mockResolvedValueOnce({ data: { id: 's1', organization_id: 'leaf', name: 'Exact' } });
      mockPost.mockResolvedValueOnce({ data: {} });
      await deleteSchool('s1', 'Exact', 'Closing');
      expect(mockPost).toHaveBeenCalledWith('/organization/schools/leaf/archive', { reason: 'Closing', intent_id: expect.any(String) }, expect.any(Object));
      expect(mockDelete).not.toHaveBeenCalled();
    });
  });

  describe('suspendSchool', () => {
    it('suspends via is_active=false (UpdateSchoolDto has no status field)', async () => {
      mockPatch.mockResolvedValue({ data: { id: 's1', status: 'suspended' } });
      const res = await suspendSchool('s1', true);
      expect(mockPatch).toHaveBeenCalledWith('/owner/schools/s1', {
        is_active: false,
      });
      expect(res.status).toBe('suspended');
    });

    it('reactivates via is_active=true', async () => {
      mockPatch.mockResolvedValue({ data: { id: 's1', status: 'active' } });
      const res = await suspendSchool('s1', false);
      expect(mockPatch).toHaveBeenCalledWith('/owner/schools/s1', {
        is_active: true,
      });
      expect(res.status).toBe('active');
    });
  });

  // ============================================================================
  // NETWORK DASHBOARD STATS
  // ============================================================================

  describe('fetchNetworkDashboardStats', () => {
    it('should compose stats from multiple endpoints', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: { totalSchools: 5, totalStudents: 500, totalStaff: 50 },
        })
        .mockResolvedValueOnce({
          data: {
            attendance_rate: 95,
            collection_rate: 80,
            total_revenue: '100000.00',
            total_invoiced: '120000.00',
          },
        });
      const res = await fetchNetworkDashboardStats();
      expect(res.total_schools).toBe(5);
      expect(res.total_revenue).toBe('100000.00');
    });
  });

  // ============================================================================
  // INSTITUTIONS
  // ============================================================================

  describe('fetchOwnerInstitutions', () => {
    it('should get institutions', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'i1' }] });
      const res = await fetchOwnerInstitutions();
      expect(mockGet).toHaveBeenCalledWith('/owner/institutions');
      expect(res).toEqual([{ id: 'i1' }]);
    });
  });

  describe('createInstitution', () => {
    it('should create institution', async () => {
      mockPost.mockResolvedValue({ data: { id: 'i1' } });
      const data = {
        name: 'New Institution',
        admin_email: 'admin@test.com',
        admin_name: 'Admin',
      };
      const res = await createInstitution(data);
      expect(mockPost).toHaveBeenCalledWith('/owner/institutions', data);
      expect(res.id).toBe('i1');
    });
  });

  // ============================================================================
  // USAGE SNAPSHOTS
  // ============================================================================

  describe('fetchLatestUsageSnapshot', () => {
    it('should get usage snapshot', async () => {
      mockGet.mockResolvedValue({
        data: { student_count: 100, storage_gb: 5 },
      });
      const res = await fetchLatestUsageSnapshot();
      expect(res.student_count).toBe(100);
    });

    it('propagates an outage instead of fabricating a zero-usage snapshot', async () => {
      mockGet.mockRejectedValue(new Error('usage snapshot unavailable'));

      await expect(fetchLatestUsageSnapshot()).rejects.toThrow(
        'usage snapshot unavailable',
      );
    });
  });

  describe('fetchUsageHistory', () => {
    it('should get usage history', async () => {
      mockGet.mockResolvedValue({ data: [{ snapshot_date: '2026-04-01' }] });
      const res = await fetchUsageHistory('t1');
      expect(mockGet).toHaveBeenCalledWith('/owner/usage/history', {
        params: { tenantId: 't1', limit: 6 },
      });
      expect(res).toEqual([{ snapshot_date: '2026-04-01' }]);
    });
  });

  describe('fetchUsageMetrics', () => {
    it('should get usage metrics', async () => {
      mockGet.mockResolvedValue({
        data: { studentsCount: 100, staffCount: 20, storageUsedMb: 500 },
      });
      const res = await fetchUsageMetrics();
      expect(mockGet).toHaveBeenCalledWith('/owner/usage/metrics');
      expect(res.studentsCount).toBe(100);
    });
  });

  describe('fetchTenantPlanCode', () => {
    it('should get plan code', async () => {
      mockGet.mockResolvedValue({ data: { planCode: 'premium' } });
      const res = await fetchTenantPlanCode();
      expect(res).toBe('premium');
    });

    it('propagates an outage instead of turning it into no plan (INV-TRUTH-001)', async () => {
      const failure = new Error('fail');
      mockGet.mockRejectedValue(failure);
      await expect(fetchTenantPlanCode()).rejects.toBe(failure);
    });
  });

  // ============================================================================
  // PLAN INSTANCES
  // ============================================================================

  describe('fetchActivePlanInstances', () => {
    it('should get active plan instances', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'pi1' }] });
      const res = await fetchActivePlanInstances();
      expect(mockGet).toHaveBeenCalledWith('/owner/plan-instances', {
        params: { status: 'active' },
      });
      expect(res).toEqual([{ id: 'pi1' }]);
    });
  });

  describe('fetchAllPlanInstances', () => {
    it('should get all plan instances', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchAllPlanInstances(50);
      expect(mockGet).toHaveBeenCalledWith('/owner/plan-instances', {
        params: { limit: 50 },
      });
    });
  });

  describe('generateOverageInvoice', () => {
    it('should generate overage invoice', async () => {
      mockPost.mockResolvedValue({ data: { id: 'inv1' } });
      // unit_price/amount are @IsExactMoney on OverageInvoiceItemDto: exact
      // decimal strings, never JSON numbers.
      const params = {
        tenantId: 't1',
        items: [
          {
            description: 'Extra students',
            quantity: 10,
            unit_price: '100.00',
            amount: '1000.00',
          },
        ],
      };
      const res = await generateOverageInvoice(params);
      expect(mockPost).toHaveBeenCalledWith(
        '/owner/billing/overage-invoice',
        params,
      );
      const body = mockPost.mock.calls[0][1] as {
        items: Array<Record<string, unknown>>;
      };
      expect(typeof body.items[0].unit_price).toBe('string');
      expect(typeof body.items[0].amount).toBe('string');
      expect(res).toEqual({ id: 'inv1' });
    });
  });

  describe('generatePlanInvoice', () => {
    it('should generate an owner-scoped plan invoice', async () => {
      mockPost.mockResolvedValue({ data: { id: 'inv1' } });
      const params = {
        planInstanceId: 'pi1',
        billingPeriodStart: '2026-04-01',
        billingPeriodEnd: '2026-04-30',
      };
      const res = await generatePlanInvoice(params);
      expect(mockPost).toHaveBeenCalledWith(
        '/owner/billing/generate-invoice',
        params,
      );
      expect(res.id).toBe('inv1');
    });
  });

  // ============================================================================
  // PLAN TEMPLATES
  // ============================================================================

  describe('fetchPlanTemplates', () => {
    it('should get plan templates', async () => {
      mockGet.mockResolvedValue({
        data: {
          items: [{ id: 'pt1' }],
          total: 1,
          hasMore: false,
          nextCursor: null,
        },
      });
      const res = await fetchPlanTemplates();
      expect(mockGet).toHaveBeenCalledWith('/plan-templates', {
        params: { limit: 100 },
      });
      expect(res).toEqual([{ id: 'pt1' }]);
    });
  });

  describe('updatePlanTemplate', () => {
    it('should PATCH the plan template', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'pt1', name: 'New' } });
      const res = await updatePlanTemplate('pt1', { name: 'New' });
      expect(mockPatch).toHaveBeenCalledWith('/plan-templates/pt1', {
        name: 'New',
      });
      expect(res).toEqual({ id: 'pt1', name: 'New' });
    });
  });

  describe('duplicatePlanTemplate', () => {
    it('should POST to the duplicate route', async () => {
      mockPost.mockResolvedValue({ data: { id: 'pt2' } });
      const res = await duplicatePlanTemplate('pt1');
      expect(mockPost).toHaveBeenCalledWith('/plan-templates/pt1/duplicate');
      expect(res).toEqual({ id: 'pt2' });
    });
  });

  describe('archivePlanTemplate', () => {
    it('should PATCH status to archived', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'pt1', status: 'archived' } });
      const res = await archivePlanTemplate('pt1');
      expect(mockPatch).toHaveBeenCalledWith('/plan-templates/pt1', {
        status: 'archived',
      });
      expect(res).toEqual({ id: 'pt1', status: 'archived' });
    });
  });

  // ============================================================================
  // AUDIT LOGS
  // ============================================================================

  describe('fetchOwnerAuditLogs', () => {
    it('should get owner audit logs', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'al1' }] });
      const res = await fetchOwnerAuditLogs(10);
      // Owner-level audit logs are served by the platform audit-logs route
      // (there is no dedicated /owner/audit-logs controller route).
      expect(mockGet).toHaveBeenCalledWith('/platform/audit-logs', {
        params: { limit: 10 },
      });
      expect(res).toEqual([{ id: 'al1' }]);
    });
  });

  // ============================================================================
  // UPGRADE REQUESTS
  // ============================================================================

  describe('fetchUpgradeRequests', () => {
    it('should get upgrade requests', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'ur1' }] });
      const res = await fetchUpgradeRequests();
      expect(mockGet).toHaveBeenCalledWith('/owner/upgrade-requests');
      expect(res).toEqual([{ id: 'ur1' }]);
    });
  });

  describe('reviewUpgradeRequest', () => {
    it('should review upgrade request', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await reviewUpgradeRequest('ur1', 'approve');
      expect(mockPost).toHaveBeenCalledWith(
        '/owner/upgrade-requests/ur1/review',
        { action: 'approve' },
      );
    });
  });

  // ============================================================================
  // PRINCIPAL TRANSFER REQUESTS
  // ============================================================================

  describe('fetchEligiblePrincipals', () => {
    it('should get eligible principals', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'p1' }] });
      const res = await fetchEligiblePrincipals('s1');
      expect(mockGet).toHaveBeenCalledWith(
        '/owner/schools/s1/eligible-principals',
      );
      expect(res).toEqual([{ id: 'p1' }]);
    });
  });

  describe('requestPrincipalTransfer', () => {
    it('should request transfer', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      const params = {
        schoolId: 's1',
        requestedPrincipalId: 'p2',
        reason: 'Rotation',
      };
      await requestPrincipalTransfer(params);
      expect(mockPost).toHaveBeenCalledWith(
        '/owner/principal-transfer-requests',
        params,
      );
    });
  });
});
