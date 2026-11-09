/**
 * Tests for lib/api/data-ops.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  ensureDepartmentExists,
  findDepartmentByName,
  ensureProgramExists,
  checkCourseExists,
  createCourse,
  createFeeProfile,
  createStudentWithProfile,
  createStaffMemberAtomic,
  logImportExecution,
  getProgramsForSchool,
  getDepartmentsForSchool,
  getUserProfileForImport,
  exportTenantBackup,
} from '@/lib/api/data-ops';

describe('api/data-ops', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: {} });
    mockPost.mockResolvedValue({ data: {} });
  });

  // ---- Ensure Exists (routed list + create, R10-18) ----

  it('ensureDepartmentExists reuses an existing department from GET /departments', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'dept1', name: 'Mathematics' }],
        meta: { total: 1, page: 1, limit: 100, hasMore: false },
        summary: { total: 1, withHeads: 0, vacant: 1 },
      },
    });
    const result = await ensureDepartmentExists('sc1', '  mathematics ');
    // existing match short-circuits — no create POST
    expect(mockGet).toHaveBeenCalledWith('/departments', {
      params: { schoolId: 'sc1', name: 'mathematics', page: 1, limit: 100 },
    });
    expect(mockPost).not.toHaveBeenCalled();
    expect(result).toBe('dept1');
  });

  it('ensureDepartmentExists creates via POST /departments when missing', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [],
        meta: { total: 0, page: 1, limit: 100, hasMore: false },
        summary: { total: 0, withHeads: 0, vacant: 0 },
      },
    });
    mockPost.mockResolvedValue({ data: { id: 'deptNew' } });
    const result = await ensureDepartmentExists('sc1', 'Science');
    expect(mockPost).toHaveBeenCalledWith('/departments', {
      name: 'Science',
      school_id: 'sc1',
    });
    expect(result).toBe('deptNew');
  });

  it('ensureDepartmentExists returns null for an empty name', async () => {
    const result = await ensureDepartmentExists('sc1', '   ');
    expect(result).toBeNull();
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('findDepartmentByName uses the server-side exact filter and verifies the response', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [
          { id: 'wrong', name: 'Applied Mathematics' },
          { id: 'target', name: 'Mathematics' },
        ],
        meta: { total: 2, page: 1, limit: 100, hasMore: false },
        summary: { total: 2, withHeads: 0, vacant: 2 },
      },
    });

    await expect(findDepartmentByName('sc1', ' mathematics ')).resolves.toEqual(
      expect.objectContaining({ id: 'target', name: 'Mathematics' }),
    );
    expect(mockGet).toHaveBeenCalledWith('/departments', {
      params: { schoolId: 'sc1', name: 'mathematics', page: 1, limit: 100 },
    });
  });

  it('ensureProgramExists reuses an existing program (program_name normalized)', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'prog1', program_name: 'Science' }],
        meta: { total: 1, page: 1, limit: 100, hasMore: false },
      },
    });
    const result = await ensureProgramExists('sc1', 'science');
    expect(mockGet).toHaveBeenCalledWith('/academic/program-pages', {
      params: { organizationId: 'sc1', page: 1, limit: 100 },
    });
    expect(mockPost).not.toHaveBeenCalled();
    expect(result).toBe('prog1');
  });

  it('ensureProgramExists creates via POST /academic/programs when missing', async () => {
    mockGet.mockResolvedValue({
      data: { data: [], meta: { total: 0, page: 1, limit: 100, hasMore: false } },
    });
    mockPost.mockResolvedValue({ data: { id: 'progNew' } });
    const result = await ensureProgramExists('sc1', 'Arts');
    expect(mockPost).toHaveBeenCalledWith(
      '/academic/programs',
      expect.objectContaining({
        program_name: 'Arts',
        organization_id: 'sc1',
        program_type: 'general',
        // duration_years is REQUIRED on CreateProgramDto — must be sent or the
        // auto-create 400s.
        duration_years: 1,
      })
    );
    // a non-empty program_code must be derived (DTO requires it)
    const body = mockPost.mock.calls[0][1] as { program_code: string };
    expect(body.program_code.length).toBeGreaterThan(0);
    expect(result).toBe('progNew');
  });

  // ---- Check / Create ----

  it('checkCourseExists matches a code in GET /academic/courses', async () => {
    mockGet.mockResolvedValue({ data: [{ course_code: 'CS101' }, { course_code: 'MATH200' }] });
    const result = await checkCourseExists('cs101');
    expect(mockGet).toHaveBeenCalledWith('/academic/courses', expect.anything());
    expect(result).toBe(true);
  });

  it('checkCourseExists returns false when course does not exist', async () => {
    mockGet.mockResolvedValue({ data: [{ course_code: 'CS101' }] });
    const result = await checkCourseExists('NEWCODE');
    expect(result).toBe(false);
  });

  it('createCourse posts the backend DTO shape (course_code/course_name/credit_hours/level)', async () => {
    mockPost.mockResolvedValue({ data: {} });
    await createCourse({ code: 'cs101', name: 'Intro to CS', program_id: 'prog1', department_id: null, credits: 3 });
    expect(mockPost).toHaveBeenCalledWith(
      '/academic/courses',
      expect.objectContaining({
        course_code: 'CS101',
        course_name: 'Intro to CS',
        credit_hours: 3,
        level: 1,
        program_id: 'prog1',
      })
    );
  });

  it('createCourse does NOT forward department_id (not whitelisted by CreateCourseDto → forbidNonWhitelisted)', async () => {
    mockPost.mockResolvedValue({ data: {} });
    await createCourse({ code: 'cs101', name: 'Intro to CS', program_id: 'prog1', department_id: 'dept-real-uuid', credits: 3 });
    const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
    expect(body).not.toHaveProperty('department_id');
  });

  it('createFeeProfile posts WITHOUT tenant_id (forbidNonWhitelisted)', async () => {
    mockPost.mockResolvedValue({ data: {} });
    await createFeeProfile({
      tenant_id: 't1',
      school_id: 'sc1',
      name: 'Tuition Fee',
      amount: '5000',
      is_mandatory: true,
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/finance/fee-profiles',
      expect.objectContaining({ name: 'Tuition Fee', amount: '5000.00', school_id: 'sc1' })
    );
    const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
    expect(body).not.toHaveProperty('tenant_id');
  });

  it('createFeeProfile sends amount as an exact decimal STRING (@IsExactMoney rejects a number)', async () => {
    mockPost.mockResolvedValue({ data: {} });
    await createFeeProfile({
      tenant_id: 't1',
      school_id: 'sc1',
      name: 'Lab Fee',
      amount: '1234.5',
      is_mandatory: true,
    });
    const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
    expect(typeof body.amount).toBe('string');
    expect(body.amount).toBe('1234.50');
  });

  it('createFeeProfile refuses an amount it cannot send exactly', async () => {
    mockPost.mockResolvedValue({ data: {} });
    await expect(
      createFeeProfile({
        tenant_id: 't1',
        school_id: 'sc1',
        name: 'Odd Fee',
        amount: '10.005',
        is_mandatory: true,
      })
    ).rejects.toThrow();
    expect(mockPost).not.toHaveBeenCalled();
  });

  // ---- Create With Profile ----

  it('createStudentWithProfile calls POST /students/create-with-profile', async () => {
    mockPost.mockResolvedValue({ data: { id: 'student1' } });
    const result = await createStudentWithProfile({
      p_full_name: 'John Doe',
      p_email: 'john@school.ac.ke',
      p_phone: '+254700000000',
      p_date_of_birth: '2010-01-01',
      p_gender: 'male',
      p_admission_number: 'ADM001',
      p_admission_date: '2026-01-06',
      p_guardian_name: 'Jane Doe',
      p_guardian_phone: '+254711111111',
      p_guardian_email: 'jane@email.com',
      p_guardian_relationship: 'mother',
      p_medical_info: null,
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/students/create-with-profile',
      expect.objectContaining({ p_full_name: 'John Doe' })
    );
    expect(result).toEqual({ id: 'student1' });
  });

  it('createStaffMemberAtomic posts the CreateStaffDto shape to POST /staff', async () => {
    mockPost.mockResolvedValue({ data: { id: 'staff1' } });
    const result = await createStaffMemberAtomic({
      p_full_name: 'Teacher A',
      p_email: 'teachera@school.ac.ke',
      p_phone: '+254722222222',
      p_role: 'teacher',
      p_department_id: 'dept1',
      p_hire_date: '2026-01-06',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/staff',
      expect.objectContaining({
        fullName: 'Teacher A',
        email: 'teachera@school.ac.ke',
        phone: '+254722222222',
        hireDate: '2026-01-06',
        role: 'teacher',
        designation: 'teacher',
        departmentId: 'dept1',
      })
    );
    expect(result).toEqual({ success: true, id: 'staff1' });
  });

  it('createStaffMemberAtomic returns {success:false,error} when POST /staff rejects', async () => {
    mockPost.mockRejectedValue({ response: { data: { message: 'Email exists' } } });
    const result = await createStaffMemberAtomic({
      p_full_name: 'Dup',
      p_email: 'dup@school.ac.ke',
      p_phone: '',
      p_role: 'teacher',
      p_department_id: null,
      p_hire_date: '2026-01-06',
    });
    expect(result.success).toBe(false);
    expect(result.error).toContain('Email exists');
  });

  it('omits a blank optional phone instead of inventing one', async () => {
    await createStaffMemberAtomic({
      p_full_name: 'Teacher B',
      p_email: 'teacherb@school.ac.ke',
      p_phone: '',
      p_role: 'teacher',
      p_department_id: null,
      p_hire_date: '2026-01-06',
    });

    expect(mockPost).toHaveBeenCalledWith(
      '/staff',
      expect.objectContaining({ phone: undefined }),
    );
  });

  // ---- Import Log ----

  it('logImportExecution calls POST /data/import/log', async () => {
    mockPost.mockResolvedValue({});
    await logImportExecution({
      action: 'log_history',
      import_type: 'students',
      file_name: 'students.csv',
      records_total: 50,
      records_success: 48,
      records_failed: 2,
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/data/import/log',
      expect.objectContaining({ import_type: 'students', records_total: 50 })
    );
  });

  // ---- School Data ----

  it('getProgramsForSchool calls GET /academic/programs with schoolId param', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'prog1', name: 'Science' }],
        meta: { total: 1, page: 1, limit: 100, hasMore: false },
      },
    });
    const result = await getProgramsForSchool('sc1');
    expect(mockGet).toHaveBeenCalledWith('/academic/program-pages', {
      params: { organizationId: 'sc1', page: 1, limit: 100 },
    });
    expect(result).toHaveLength(1);
  });

  it('getDepartmentsForSchool calls GET /departments with schoolId param', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'dept1', name: 'Mathematics' }],
        meta: { total: 1, page: 1, limit: 100, hasMore: false },
      },
    });
    const result = await getDepartmentsForSchool('sc1');
    expect(mockGet).toHaveBeenCalledWith('/departments', {
      params: { schoolId: 'sc1', page: 1, limit: 100 },
    });
    expect(result).toHaveLength(1);
  });

  it('getUserProfileForImport resolves to GET /users/me/profile', async () => {
    mockGet.mockResolvedValue({ data: { tenant_id: 't1', school_id: 'sc1' } });
    const result = await getUserProfileForImport('u1');
    expect(mockGet).toHaveBeenCalledWith('/users/me/profile');
    expect(result.tenant_id).toBe('t1');
    expect(result.school_id).toBe('sc1');
  });

  // ---- Export ----
  // R10-19: must POST the real /backup/export route (the previous
  // GET /data/export/batch route was never routed on the backend).

  it('exportTenantBackup calls the real POST /backup/export route', async () => {
    const payload = {
      exportedAt: '2026-06-13T00:00:00.000Z',
      tenantId: 't1',
      tables: { students: [{ id: 's1' }] },
      metadata: { version: '1.0', tableCount: 1, totalRecords: 1, complete: true },
    };
    mockPost.mockResolvedValue({ data: payload });
    const result = await exportTenantBackup();
    expect(mockPost).toHaveBeenCalledWith('/backup/export');
    expect(mockGet).not.toHaveBeenCalledWith(
      '/data/export/batch',
      expect.anything()
    );
    expect(result).toEqual(payload);
  });
});
