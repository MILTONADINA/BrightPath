/**
 * Tests for lib/api/student-import.ts
 *
 * Note: student-import.ts imports getUser from '@/lib/auth/authService' in addition to backendApi.
 * All calls target REAL routed backend endpoints (R10-14, R10-15).
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
  },
}));

const mockGetUser = vi.fn();
vi.mock('@/lib/auth/authService', () => ({
  getUser: (...args: unknown[]) => mockGetUser(...args),
}));

import {
  getStudentImportContext,
  getClassSectionsForStudentImport,
  getClassesWithPrograms,
  checkDuplicateAdmissionNumber,
  getClassSectionByName,
  createStudentWithProfileFromImport,
  assignStudentToClass,
} from '@/lib/api/student-import';

const onePageClasses = (rows: Array<{ id: string; name: string }>) => ({
  data: { data: rows, meta: { hasMore: false } },
});

describe('api/student-import', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    mockGet.mockResolvedValue({ data: {} });
    mockPost.mockResolvedValue({ data: { id: 'new' } });
    mockPatch.mockResolvedValue({});
    mockGetUser.mockResolvedValue({ id: 'u1', email: 'admin@school.com' });
  });

  // ---- User Context (R10-14: must use /users/me/profile) ----

  it('getStudentImportContext calls getUser and GET /users/me/profile, returns user and profile', async () => {
    mockGetUser.mockResolvedValue({ id: 'u1', email: 'admin@school.com' });
    mockGet.mockResolvedValue({ data: { tenant_id: 't1', school_id: 'sc1' } });

    const result = await getStudentImportContext();
    expect(mockGetUser).toHaveBeenCalled();
    expect(mockGet).toHaveBeenCalledWith('/users/me/profile');
    expect(result.user.id).toBe('u1');
    expect(result.profile.tenant_id).toBe('t1');
  });

  it('getStudentImportContext throws when user is not authenticated', async () => {
    mockGetUser.mockResolvedValue(null);
    await expect(getStudentImportContext()).rejects.toThrow('Not authenticated');
  });

  it('getStudentImportContext throws when no tenant found', async () => {
    mockGetUser.mockResolvedValue({ id: 'u1' });
    mockGet.mockResolvedValue({ data: { tenant_id: null } });
    await expect(getStudentImportContext()).rejects.toThrow('No tenant found');
  });

  // ---- Reference Data (R10-15: must use routed /classes) ----

  it('getClassSectionsForStudentImport pages GET /classes and returns names', async () => {
    mockGet.mockResolvedValue(
      onePageClasses([
        { id: 'c1', name: '3A' },
        { id: 'c2', name: '3B' },
      ])
    );
    const result = await getClassSectionsForStudentImport();
    expect(mockGet).toHaveBeenCalledWith('/classes', { params: { page: 1, limit: 100 } });
    expect(result).toEqual([{ name: '3A' }, { name: '3B' }]);
  });

  it('getClassSectionsForStudentImport pages through meta.hasMore', async () => {
    mockGet
      .mockResolvedValueOnce({ data: { data: [{ id: 'c1', name: 'A' }], meta: { hasMore: true } } })
      .mockResolvedValueOnce({ data: { data: [{ id: 'c2', name: 'B' }], meta: { hasMore: false } } });
    const result = await getClassSectionsForStudentImport();
    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(result.map((c) => c.name)).toEqual(['A', 'B']);
  });

  it('fails closed instead of returning a silently capped class reference list', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: Array.from({ length: 10_001 }, (_, index) => ({
          id: `class-${index}`,
          name: `Class ${index}`,
        })),
        meta: { hasMore: false },
      },
    });

    await expect(getClassSectionsForStudentImport()).rejects.toThrow(
      'Student import class reference list has more than 10000 matching rows',
    );
  });

  it('getClassesWithPrograms returns class names with null program (no backend relation)', async () => {
    mockGet.mockResolvedValue(onePageClasses([{ id: 'c1', name: 'Form 2A' }]));
    const result = await getClassesWithPrograms();
    expect(mockGet).toHaveBeenCalledWith('/classes', { params: { page: 1, limit: 100 } });
    expect(result[0]).toEqual({ name: 'Form 2A', program: null });
  });

  // ---- Duplicate / Lookup Checks ----

  it('checkDuplicateAdmissionNumber matches an admission_number from GET /students', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 's1', admission_number: 'A001' }] });
    const result = await checkDuplicateAdmissionNumber('a001');
    expect(mockGet).toHaveBeenCalledWith('/students', { params: { search: 'a001', limit: 50 } });
    expect(result?.id).toBe('s1');
  });

  it('checkDuplicateAdmissionNumber returns null when no exact match', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 's9', admission_number: 'A0010' }] });
    const result = await checkDuplicateAdmissionNumber('A001');
    expect(result).toBeNull();
  });

  it('checkDuplicateAdmissionNumber returns null for empty input without calling backend', async () => {
    const result = await checkDuplicateAdmissionNumber('  ');
    expect(result).toBeNull();
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('getClassSectionByName resolves a class id by trimmed, case-insensitive name', async () => {
    mockGet.mockResolvedValue(onePageClasses([{ id: 'cs1', name: 'Form 1A' }]));
    const result = await getClassSectionByName('  form 1a  ', 't1');
    expect(mockGet).toHaveBeenCalledWith('/classes', { params: { page: 1, limit: 100 } });
    expect(result?.id).toBe('cs1');
  });

  it('getClassSectionByName rejects when a requested class is unknown', async () => {
    mockGet.mockResolvedValue(onePageClasses([{ id: 'cs1', name: 'Form 1A' }]));
    await expect(getClassSectionByName('Form 9Z', 't1')).rejects.toThrow('Class "Form 9Z" was not found');
  });

  // ---- Student Creation (atomic, routed) ----

  it('createStudentWithProfileFromImport posts the p_* shape to /students/create-with-profile', async () => {
    mockPost.mockResolvedValue({ data: { id: 'stu1', profile_id: 'pr1' } });
    const result = await createStudentWithProfileFromImport({
      full_name: 'Jane Doe',
      email: 'jane@example.com',
      admission_number: 'A001',
    }, '2031-07-09');
    expect(mockPost).toHaveBeenCalledWith(
      '/students/create-with-profile',
      expect.objectContaining({
        p_full_name: 'Jane Doe',
        p_admission_number: 'A001',
        p_admission_date: '2031-07-09',
      })
    );
    // ledger students-22: the learner has no email or phone column, so neither is sent.
    const sent: unknown = mockPost.mock.calls[0][1];
    expect(sent).not.toHaveProperty('p_email');
    expect(sent).not.toHaveProperty('p_phone');
    expect(result).toEqual({ id: 'stu1', profile_id: 'pr1' });
  });

  it('createStudentWithProfileFromImport sends no learner email or phone (ledger students-22)', async () => {
    mockPost.mockResolvedValue({ data: { id: 'stu2' } });
    await createStudentWithProfileFromImport(
      { full_name: 'No Email', admission_number: 'NE01' },
      '2031-07-09',
    );
    const sent: unknown = mockPost.mock.calls[0][1];
    expect(sent).not.toHaveProperty('p_email');
    expect(sent).not.toHaveProperty('p_phone');
  });

  it('assignStudentToClass calls PATCH /students/:profileId/class with class_id', async () => {
    mockPatch.mockResolvedValue({});
    await assignStudentToClass('pr1', 'cs1');
    expect(mockPatch).toHaveBeenCalledWith('/students/pr1/class', { class_id: 'cs1' });
  });

  it('resumes class assignment after a committed create and failed class PATCH', async () => {
    mockGet.mockResolvedValueOnce({ data: { tenant_id: 't1' } });
    await getStudentImportContext();
    mockPost.mockResolvedValueOnce({ data: { id: 'student-resume', profile_id: 'profile-resume' } });

    const input = { full_name: 'Resume Tagged', admission_number: 'RESUME-009' };
    const created = await createStudentWithProfileFromImport(input, '2031-07-09');
    expect(created.id).toBe('student-resume');

    mockPatch.mockRejectedValueOnce(new Error('class patch unavailable'));
    await expect(assignStudentToClass('profile-resume', 'class-tagged')).rejects.toThrow('class patch unavailable');

    mockGet.mockResolvedValueOnce({ data: [{ id: 'student-resume', admission_number: 'RESUME-009' }] });
    await expect(checkDuplicateAdmissionNumber('RESUME-009')).resolves.toBeNull();
    await expect(createStudentWithProfileFromImport(input, '2031-07-09')).resolves.toEqual({
      id: 'student-resume',
      profile_id: 'profile-resume',
    });
    expect(mockPost).toHaveBeenCalledTimes(1);

    mockPatch.mockResolvedValueOnce({});
    await assignStudentToClass('profile-resume', 'class-tagged');
    expect(mockPatch).toHaveBeenLastCalledWith('/students/profile-resume/class', { class_id: 'class-tagged' });
    expect(sessionStorage.getItem('brightpath:student-import:resume')).toBeNull();
  });
});
