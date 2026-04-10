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
  ensureProgramExists,
  checkCourseExists,
  createCourse,
  createFeeProfile,
  isPrincipalRoleTaken,
  createStudentWithProfile,
  createStaffMemberAtomic,
  logImportExecution,
  getProgramsForSchool,
  getDepartmentsForSchool,
  getUserProfileForImport,
  fetchTableBatchForExport,
} from '@/lib/api/data-ops';

describe('api/data-ops', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: {} });
    mockPost.mockResolvedValue({ data: {} });
  });

  // ---- Ensure Exists ----

  it('ensureDepartmentExists calls POST /organization/departments/ensure', async () => {
    mockPost.mockResolvedValue({ data: { id: 'dept1' } });
    const result = await ensureDepartmentExists('sc1', 'Mathematics');
    expect(mockPost).toHaveBeenCalledWith('/organization/departments/ensure', {
      schoolId: 'sc1',
      name: 'Mathematics',
    });
    expect(result).toBe('dept1');
  });

  it('ensureDepartmentExists returns null when data is falsy', async () => {
    mockPost.mockResolvedValue({ data: null });
    const result = await ensureDepartmentExists('sc1', 'Unknown');
    expect(result).toBeNull();
  });

  it('ensureProgramExists calls POST /academic/programs/ensure', async () => {
    mockPost.mockResolvedValue({ data: { id: 'prog1' } });
    const result = await ensureProgramExists('sc1', 'Science');
    expect(mockPost).toHaveBeenCalledWith('/academic/programs/ensure', {
      schoolId: 'sc1',
      name: 'Science',
    });
    expect(result).toBe('prog1');
  });

  it('ensureProgramExists returns null when data is falsy', async () => {
    mockPost.mockResolvedValue({ data: null });
    const result = await ensureProgramExists('sc1', 'Unknown');
    expect(result).toBeNull();
  });

  // ---- Check / Create ----

  it('checkCourseExists calls GET /academic/courses/check with code param', async () => {
    mockGet.mockResolvedValue({ data: { exists: true } });
    const result = await checkCourseExists('CS101');
    expect(mockGet).toHaveBeenCalledWith('/academic/courses/check', {
      params: { code: 'CS101' },
    });
    expect(result).toBe(true);
  });

  it('checkCourseExists returns false when course does not exist', async () => {
    mockGet.mockResolvedValue({ data: { exists: false } });
    const result = await checkCourseExists('NEWCODE');
    expect(result).toBe(false);
  });

  it('createCourse calls POST /academic/courses', async () => {
    mockPost.mockResolvedValue({ data: {} });
    await createCourse({ code: 'CS101', name: 'Intro to CS', program_id: 'prog1', department_id: null, credits: 3 });
    expect(mockPost).toHaveBeenCalledWith(
      '/academic/courses',
      expect.objectContaining({ code: 'CS101', name: 'Intro to CS' })
    );
  });

  it('createFeeProfile calls POST /finance/fee-profiles', async () => {
    mockPost.mockResolvedValue({ data: {} });
    await createFeeProfile({
      tenant_id: 't1',
      school_id: 'sc1',
      name: 'Tuition Fee',
      amount: 5000,
      is_mandatory: true,
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/finance/fee-profiles',
      expect.objectContaining({ name: 'Tuition Fee', amount: 5000 })
    );
  });

  // ---- Principal Check ----

  it('isPrincipalRoleTaken calls GET /organization/schools/:id/principal/check', async () => {
    mockGet.mockResolvedValue({ data: { taken: true } });
    const result = await isPrincipalRoleTaken('t1', 'sc1');
    expect(mockGet).toHaveBeenCalledWith('/organization/schools/sc1/principal/check');
    expect(result).toBe(true);
  });

  it('isPrincipalRoleTaken returns false when not taken', async () => {
    mockGet.mockResolvedValue({ data: { taken: false } });
    const result = await isPrincipalRoleTaken('t1', 'sc2');
    expect(result).toBe(false);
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

  it('createStaffMemberAtomic calls POST /staff/create-atomic', async () => {
    mockPost.mockResolvedValue({ data: { success: true } });
    const result = await createStaffMemberAtomic({
      p_full_name: 'Teacher A',
      p_email: 'teachera@school.ac.ke',
      p_phone: '+254722222222',
      p_role: 'teacher',
      p_department_id: 'dept1',
      p_hire_date: '2026-01-06',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/staff/create-atomic',
      expect.objectContaining({ p_full_name: 'Teacher A' })
    );
    expect(result).toEqual({ success: true });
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
    mockGet.mockResolvedValue({ data: [{ id: 'prog1', name: 'Science' }] });
    const result = await getProgramsForSchool('sc1');
    expect(mockGet).toHaveBeenCalledWith('/academic/programs', { params: { schoolId: 'sc1' } });
    expect(result).toHaveLength(1);
  });

  it('getDepartmentsForSchool calls GET /organization/departments with schoolId param', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'dept1', name: 'Mathematics' }] });
    const result = await getDepartmentsForSchool('sc1');
    expect(mockGet).toHaveBeenCalledWith('/organization/departments', {
      params: { schoolId: 'sc1' },
    });
    expect(result).toHaveLength(1);
  });

  it('getUserProfileForImport calls GET /users/profile/:id/import-context', async () => {
    mockGet.mockResolvedValue({ data: { tenant_id: 't1', school_id: 'sc1' } });
    const result = await getUserProfileForImport('u1');
    expect(mockGet).toHaveBeenCalledWith('/users/profile/u1/import-context');
    expect(result.tenant_id).toBe('t1');
    expect(result.school_id).toBe('sc1');
  });

  // ---- Export ----

  it('fetchTableBatchForExport calls GET /data/export/batch with correct params', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 's1', name: 'John' }] });
    const result = await fetchTableBatchForExport('students', ['id', 'name'], 0, 99);
    expect(mockGet).toHaveBeenCalledWith('/data/export/batch', {
      params: { table: 'students', columns: 'id,name', from: 0, to: 99 },
    });
    expect(result).toHaveLength(1);
  });
});
