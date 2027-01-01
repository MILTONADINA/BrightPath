/**
 * Tests for lib/api/admin.ts
 *
 * Mocks backendApi, tests each exported function.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchAdminStats,
  fetchUsersWithRoles,
  fetchTenantUsersWithRoles,
  fetchAllRoles,
  fetchSchoolSettings,
  updateSchoolSettings,
  fetchTerms,
  fetchAcademicYears,
  fetchPrograms,
  createProgram,
  updateProgram,
  deleteProgram,
  fetchIntegrations,
  updateIntegration,
  testMpesaConnection,
  fetchSchoolProfile,
  updateSchoolProfile,
  fetchAcademicYearsForSettings,
  fetchTermsForAcademicYear,
  fetchCommunicationSettings,
  saveCommunicationSettings,
  fetchTenantConfig,
  saveTenantConfig,
  fetchResearchProjects,
  fetchStaffSupervisors,
  fetchProgramEnrollments,
  saveResearchProject,
  deleteResearchProject,
  fetchProgramsWithDetails,
  fetchProgramEnrollmentCounts,
  saveProgramWithDetails,
  fetchAdminRecentActivity,
  fetchCostMetrics,
  decodeCostMetrics,
  COST_METRICS_AVAILABLE,
} from '@/lib/api/admin';

describe('admin API', () => {
  beforeEach(() => vi.clearAllMocks());

  // ---- Dashboard ----
  it('fetchAdminStats returns stats', async () => {
    mockGet.mockResolvedValue({ data: { totalStudents: 100, totalStaff: 20 } });
    const stats = await fetchAdminStats('t1');
    expect(stats.totalStudents).toBe(100);
    expect(stats.totalStaff).toBe(20);
    expect(stats.activeClasses).toBe(0);
  });

  // ---- Users & Roles ----
  it('fetchUsersWithRoles returns users', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'u1', full_name: 'Alice' }] });
    const users = await fetchUsersWithRoles('t1');
    expect(users).toHaveLength(1);
    expect(mockGet).toHaveBeenCalledWith('/users/profiles-with-roles');
  });

  it('fetchTenantUsersWithRoles exhausts pages and preserves server search', async () => {
    const first = Array.from({ length: 100 }, (_, index) => ({
      id: `page-one-${index + 1}`,
    }));
    mockGet
      .mockResolvedValueOnce({
        data: {
          items: first,
          pageInfo: { hasMore: true, nextCursor: 'page-one-100', total: 101 },
        },
      })
      .mockResolvedValueOnce({
        data: {
          items: [{ id: 'tagged-row-101' }],
          pageInfo: { hasMore: false, nextCursor: null, total: 101 },
        },
      });

    const users = await fetchTenantUsersWithRoles('t1', 'tagged search');

    expect(users).toHaveLength(101);
    expect(users[100]?.id).toBe('tagged-row-101');
    expect(mockGet).toHaveBeenNthCalledWith(1, '/users/profiles-with-roles/page', {
      params: { limit: 100, search: 'tagged search' },
    });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/users/profiles-with-roles/page', {
      params: { limit: 100, search: 'tagged search', cursor: 'page-one-100' },
    });
  });

  it('fetchAllRoles returns roles', async () => {
    mockGet.mockResolvedValue({ data: [{ role: 'admin' }] });
    const roles = await fetchAllRoles();
    expect(roles).toEqual([{ role: 'admin' }]);
    expect(mockGet).toHaveBeenCalledWith('/user-roles/all');
  });

  // ---- School Settings ----
  it('fetchSchoolSettings returns settings', async () => {
    mockGet.mockResolvedValue({ data: { id: 's1', name: 'Test School' } });
    const settings = await fetchSchoolSettings('t1');
    expect(settings!.name).toBe('Test School');
  });

  it('fetchSchoolSettings returns null on error', async () => {
    mockGet.mockRejectedValue(new Error('fail'));
    const settings = await fetchSchoolSettings('t1');
    expect(settings).toBeNull();
  });

  it('updateSchoolSettings patches school', async () => {
    mockPatch.mockResolvedValue({});
    mockGet.mockResolvedValueOnce({ data: { name: 'Original' } });
    mockPost.mockResolvedValueOnce({ data: {} });
    await updateSchoolSettings('s1', { name: 'New Name' });
    expect(mockPost).toHaveBeenCalledWith('/organization/schools/s1/name-versions', { display_name: 'New Name', base_version: 0, intent_id: expect.any(String) }, expect.any(Object));
  });

  it('fetchTerms returns terms', async () => {
    mockGet.mockResolvedValue({ data: { data: [{ id: 'term1', name: 'Term 1' }] } });
    const terms = await fetchTerms('t1');
    expect(terms).toHaveLength(1);
  });

  it('fetchAcademicYears returns years', async () => {
    mockGet.mockResolvedValue({ data: { data: [{ id: 'ay1' }], meta: { total: 1, limit: 100, hasMore: false, nextCursor: null } } });
    const years = await fetchAcademicYears('t1');
    expect(years).toHaveLength(1);
  });

  // ---- Programs ----
  it('fetchPrograms returns programs', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'p1', name: 'CS' }],
      meta: { total: 1, page: 1, limit: 100, hasMore: false },
    });
    const programs = await fetchPrograms('t1');
    expect(programs).toHaveLength(1);
    expect(mockGet).toHaveBeenCalledWith('/academic/program-pages', {
      params: { page: 1, limit: 100 },
    });
  });

  it('createProgram posts program', async () => {
    mockPost.mockResolvedValue({});
    await createProgram({ name: 'CS', tenant_id: 't1' } as never);
    expect(mockPost).toHaveBeenCalledWith(
      '/academic/programs',
      expect.objectContaining({ name: 'CS' })
    );
  });

  it('updateProgram patches program', async () => {
    mockPatch.mockResolvedValue({});
    await updateProgram('p1', { name: 'Updated' });
    expect(mockPatch).toHaveBeenCalledWith('/academic/programs/p1', { name: 'Updated' });
  });

  it('deleteProgram deletes program', async () => {
    mockDelete.mockResolvedValue({});
    await deleteProgram('p1');
    expect(mockDelete).toHaveBeenCalledWith('/academic/programs/p1');
  });

  // ---- Integrations ----
  it('fetchIntegrations returns integrations', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'i1', name: 'M-Pesa', type: 'payment', is_enabled: true }],
    });
    const integrations = await fetchIntegrations('t1');
    expect(integrations).toHaveLength(1);
  });

  it('updateIntegration patches integration', async () => {
    mockPatch.mockResolvedValue({});
    await updateIntegration('i1', { is_enabled: false });
    expect(mockPatch).toHaveBeenCalledWith('/integrations/i1', { is_enabled: false });
  });

  it('testMpesaConnection tests connection', async () => {
    mockPost.mockResolvedValue({ data: { success: true } });
    const result = await testMpesaConnection({ consumer_key: 'ck' });
    expect(result.success).toBe(true);
  });

  // ---- School Profile ----
  it('fetchSchoolProfile returns profile', async () => {
    mockGet.mockResolvedValue({ data: { id: 's1', name: 'School' } });
    const result = await fetchSchoolProfile('s1');
    expect(result!.name).toBe('School');
  });

  it('updateSchoolProfile patches profile', async () => {
    mockPatch.mockResolvedValue({});
    mockGet.mockResolvedValueOnce({ data: { name: 'Original' } });
    mockPost.mockResolvedValueOnce({ data: {} });
    await updateSchoolProfile('s1', { name: 'New School' });
    expect(mockPost).toHaveBeenCalledWith('/organization/schools/s1/name-versions', { display_name: 'New School', base_version: 0, intent_id: expect.any(String) }, expect.any(Object));
  });

  it('fetchAcademicYearsForSettings returns data', async () => {
    mockGet.mockResolvedValue({ data: { data: [{ id: 'ay1' }], meta: { total: 1, limit: 100, hasMore: false, nextCursor: null } } });
    const result = await fetchAcademicYearsForSettings();
    expect(result).toHaveLength(1);
    expect(mockGet).toHaveBeenCalledWith('/academic/years', { params: { limit: 100 } });
  });

  it('fetchTermsForAcademicYear returns terms', async () => {
    mockGet.mockResolvedValue({ data: { data: [{ id: 'term1' }] } });
    const result = await fetchTermsForAcademicYear('ay1');
    expect(result).toHaveLength(1);
  });

  // ---- Communication Settings ----
  it('fetchCommunicationSettings returns settings', async () => {
    mockGet.mockResolvedValue({
      data: { enable_sms: true, enable_whatsapp: false, enable_email: true },
    });
    const result = await fetchCommunicationSettings('t1');
    expect(result!.enable_sms).toBe(true);
  });

  it('saveCommunicationSettings posts settings', async () => {
    mockPost.mockResolvedValue({});
    await saveCommunicationSettings('t1', {
      enable_sms: true,
      enable_whatsapp: true,
      enable_email: true,
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/communication/settings',
      expect.objectContaining({ enable_sms: true })
    );
  });

  // ---- Tenant Config ----
  it('fetchTenantConfig returns config', async () => {
    mockGet.mockResolvedValue({ data: { config: { theme: 'dark' } } });
    const result = await fetchTenantConfig('t1');
    expect(result!.config.theme).toBe('dark');
  });

  it('saveTenantConfig posts config', async () => {
    mockPost.mockResolvedValue({});
    await saveTenantConfig('t1', { theme: 'light' });
    expect(mockPost).toHaveBeenCalledWith('/organization/t1/config', {
      config: { theme: 'light' },
    });
  });

  // ---- Research Projects ----
  it('fetchResearchProjects returns projects', async () => {
    mockGet.mockResolvedValue({ data: { data: [{ id: 'rp1', title: 'AI in Education' }] } });
    const result = await fetchResearchProjects('t1');
    expect(result).toHaveLength(1);
  });

  it('fetchStaffSupervisors maps response', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 's1', first_name: 'Dr', last_name: 'Smith' }] });
    const result = await fetchStaffSupervisors('t1');
    expect(result[0].profiles!.full_name).toBe('Dr Smith');
    expect(mockGet).toHaveBeenCalledWith('/staff', {
      params: { limit: 100 },
    });
  });

  it('fetchStaffSupervisors unwraps the paginated { data, meta } envelope before mapping', async () => {
    // GET /staff paginates ({ data, meta }); without unwrapping, .map crashes.
    mockGet.mockResolvedValue({
      data: {
        data: [
          { id: 's1', first_name: 'Dr', last_name: 'Smith' },
          { id: 's2', first_name: 'Prof', last_name: 'Jones' },
        ],
        meta: { total: 2, page: 1, limit: 25 },
      },
    });
    const result = await fetchStaffSupervisors('t1');
    expect(result).toHaveLength(2);
    expect(result[1].profiles!.full_name).toBe('Prof Jones');
  });

  it('fetchResearchProjects walks every cursor page (INV-TRUTH-004)', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: { data: [{ id: 'rp1' }], meta: { total: 2, limit: 1, hasMore: true, nextCursor: 'c1' } },
      })
      .mockResolvedValueOnce({
        data: { data: [{ id: 'rp2' }], meta: { total: 2, limit: 1, hasMore: false, nextCursor: null } },
      });
    const result = await fetchResearchProjects('t1');
    expect(result.map((r) => r.id)).toEqual(['rp1', 'rp2']);
    expect(mockGet).toHaveBeenLastCalledWith('/academic/research-projects', {
      params: { limit: 100, after: 'c1' },
    });
  });

  it('fetchProgramEnrollments walks every cursor page (INV-TRUTH-004)', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: { data: [{ id: 'pe1' }], meta: { total: 2, limit: 1, hasMore: true, nextCursor: 'c1' } },
      })
      .mockResolvedValueOnce({
        data: { data: [{ id: 'pe2' }], meta: { total: 2, limit: 1, hasMore: false, nextCursor: null } },
      });
    const result = await fetchProgramEnrollments('t1');
    expect(result.map((r) => r.id)).toEqual(['pe1', 'pe2']);
  });

  it('fetchProgramEnrollments returns enrollments', async () => {
    mockGet.mockResolvedValue({ data: { data: [{ id: 'pe1' }] } });
    const result = await fetchProgramEnrollments('t1');
    expect(result).toHaveLength(1);
  });

  it('saveResearchProject creates new project', async () => {
    mockPost.mockResolvedValue({});
    await saveResearchProject('t1', { title: 'New' } as never);
    expect(mockPost).toHaveBeenCalledWith(
      '/academic/research-projects',
      expect.objectContaining({ title: 'New' })
    );
  });

  it('saveResearchProject updates existing project', async () => {
    mockPatch.mockResolvedValue({});
    await saveResearchProject('t1', { title: 'Updated' } as never, 'rp1');
    expect(mockPatch).toHaveBeenCalledWith(
      '/academic/research-projects/rp1',
      expect.objectContaining({ title: 'Updated' })
    );
  });

  it('saveResearchProject strips blank optional fields so @IsUUID/@IsDateString optionals do not 400', async () => {
    // The dialog emits "" for an unselected co-supervisor / unset proposal date.
    // class-validator @IsOptional only skips undefined/null, so "" would still hit
    // @IsUUID / @IsDateString and the global ValidationPipe returns 400. The save
    // layer must omit blank optionals (the common "no co-supervisor" case).
    mockPost.mockResolvedValue({});
    await saveResearchProject(
      't1',
      {
        title: 'Thesis',
        research_type: 'thesis',
        student_program_enrollment_id: 'pe1',
        supervisor_id: 'sup1',
        abstract: '',
        co_supervisor_id: '',
        status: '',
        proposal_date: '',
        keywords: '',
      } as never,
      undefined
    );
    const [, body] = mockPost.mock.calls[0];
    expect(body.co_supervisor_id).toBeUndefined();
    expect(body.proposal_date).toBeUndefined();
    expect(body.abstract).toBeUndefined();
    expect(body.status).toBeUndefined();
    expect(body.keywords).toBeUndefined();
    // Required fields still pass through.
    expect(body.title).toBe('Thesis');
    expect(body.supervisor_id).toBe('sup1');
  });

  it('saveResearchProject keeps populated optional fields', async () => {
    mockPost.mockResolvedValue({});
    await saveResearchProject(
      't1',
      {
        title: 'Thesis',
        research_type: 'thesis',
        student_program_enrollment_id: 'pe1',
        supervisor_id: 'sup1',
        co_supervisor_id: 'cosup1',
        proposal_date: '2026-01-01',
      } as never,
      undefined
    );
    const [, body] = mockPost.mock.calls[0];
    expect(body.co_supervisor_id).toBe('cosup1');
    expect(body.proposal_date).toBe('2026-01-01');
  });

  it('deleteResearchProject deletes project', async () => {
    mockDelete.mockResolvedValue({});
    await deleteResearchProject('rp1');
    expect(mockDelete).toHaveBeenCalledWith('/academic/research-projects/rp1');
  });

  // ---- Programs Management ----
  it('fetchProgramsWithDetails maps the backend program_* fields', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'p1',
          program_name: 'CS',
          program_code: 'CS101',
          program_type: 'undergraduate',
          is_active: true,
        },
      ],
      meta: { total: 1, page: 1, limit: 100, hasMore: false },
    });
    const result = await fetchProgramsWithDetails('t1');
    expect(mockGet).toHaveBeenCalledWith('/academic/program-pages', {
      params: { organizationId: 't1', page: 1, limit: 100 },
    });
    expect(result[0].program_name).toBe('CS');
    expect(result[0].program_code).toBe('CS101');
    expect(result[0].program_type).toBe('undergraduate');
  });

  it('fetchProgramsWithDetails keeps a program returned after the first 100', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: [{ id: 'p1', program_name: 'First page' }],
        meta: { total: 101, page: 1, limit: 100, hasMore: true },
      })
      .mockResolvedValueOnce({
        data: [{ id: 'p101', program_name: 'Program 101' }],
        meta: { total: 101, page: 2, limit: 100, hasMore: false },
      });

    const result = await fetchProgramsWithDetails('t1');

    expect(result.map((program) => program.id)).toEqual(['p1', 'p101']);
    expect(mockGet).toHaveBeenNthCalledWith(2, '/academic/program-pages', {
      params: { organizationId: 't1', page: 2, limit: 100 },
    });
  });

  it('fetchProgramEnrollmentCounts returns counts', async () => {
    mockGet.mockResolvedValue({ data: { p1: 50 } });
    const result = await fetchProgramEnrollmentCounts('t1');
    expect(result.p1).toBe(50);
  });

  it('saveProgramWithDetails creates new program with the DTO contract', async () => {
    mockPost.mockResolvedValue({});
    await saveProgramWithDetails('t1', 's1', {
      program_code: 'CS101',
      program_name: 'CS',
      program_type: 'undergraduate',
      duration_years: '4',
      credit_hours_required: '120',
    } as never);
    const [path, body] = mockPost.mock.calls[0];
    expect(path).toBe('/academic/programs');
    // Required program_* fields are sent; numeric coercion applied; no tenant_id.
    expect(body).toMatchObject({
      program_code: 'CS101',
      program_name: 'CS',
      program_type: 'undergraduate',
      organization_id: 's1',
      duration_years: 4,
      credit_hours_required: 120,
    });
    expect(body).not.toHaveProperty('tenant_id');
    expect(body).not.toHaveProperty('name');
    expect(body).not.toHaveProperty('code');
  });

  it('saveProgramWithDetails updates existing program', async () => {
    mockPatch.mockResolvedValue({});
    await saveProgramWithDetails(
      't1',
      's1',
      { program_code: 'CS102', program_name: 'Updated' } as never,
      'p1'
    );
    expect(mockPatch).toHaveBeenCalledWith('/academic/programs/p1', expect.any(Object));
  });

  // ---- Activity Logs ----
  it('fetchAdminRecentActivity returns logs', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [
          {
            id: 'log1',
            event_type: 'login_success',
            description: 'User signed in',
            severity: 'low',
          },
        ],
        meta: { total: 1, limit: 5, hasMore: false, nextCursor: null },
      },
    });
    const result = await fetchAdminRecentActivity(5);
    expect(result).toHaveLength(1);
    expect(result[0].event_type).toBe('login_success');
    expect(mockGet).toHaveBeenCalledWith('/security/audit-logs', { params: { limit: 5 } });
  });

  // ---- Cost Metrics ----
  it('fetchCostMetrics returns metrics', async () => {
    mockGet.mockResolvedValue({
      data: {
        apiRequests: { current: 100, estimated: 200, limit: 1000 },
        databaseSize: { current: 50, estimated: 60, limit: 500 },
        storage: { current: 10, estimated: 15, limit: 100 },
        realtimeConnections: { current: 5, estimated: 5, limit: 50 },
        estimatedMonthlyCost: '25.00',
        costBreakdown: {
          database: '10.00',
          storage: '5.00',
          api: '5.00',
          realtime: '5.00',
        },
      },
    });
    const result = await fetchCostMetrics();
    expect(result.estimatedMonthlyCost).toBe('25.00');
  });

  it('preserves exact cost strings above the IEEE-754 safe boundary', () => {
    const result = decodeCostMetrics({
      apiRequests: { current: 1, estimated: 1, limit: 500000 },
      databaseSize: { current: 1, estimated: 1, limit: 8192 },
      storage: { current: 1, estimated: 1, limit: 102400 },
      realtimeConnections: { current: 0, estimated: 0, limit: 200 },
      estimatedMonthlyCost: '90071992547409.93',
      costBreakdown: {
        database: '90071992547409.93',
        storage: '0.00',
        api: '0.00',
        realtime: '0.00',
      },
    });

    expect(result.estimatedMonthlyCost).toBe('90071992547409.93');
    expect(result.costBreakdown.database).toBe('90071992547409.93');
  });

  it('rejects numeric or non-canonical money from the cost endpoint', () => {
    const base = {
      apiRequests: { current: 1, estimated: 1, limit: 500000 },
      databaseSize: { current: 1, estimated: 1, limit: 8192 },
      storage: { current: 1, estimated: 1, limit: 102400 },
      realtimeConnections: { current: 0, estimated: 0, limit: 200 },
      estimatedMonthlyCost: '25.00',
      costBreakdown: {
        database: '0.00',
        storage: '0.00',
        api: '0.00',
        realtime: '0.00',
      },
    };

    expect(() =>
      decodeCostMetrics({ ...base, estimatedMonthlyCost: 25 }),
    ).toThrow(/Invalid cost metrics response/);
    expect(() =>
      decodeCostMetrics({ ...base, estimatedMonthlyCost: '025.00' }),
    ).toThrow(/Invalid cost metrics response/);
  });

  it('enables cost monitoring now that GET /admin/cost-metrics exists', () => {
    expect(COST_METRICS_AVAILABLE).toBe(true);
  });
});
