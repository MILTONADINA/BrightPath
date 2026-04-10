/**
 * Tests for lib/api/student-import.ts
 *
 * Note: student-import.ts imports getUser from '@/lib/auth/authService' in addition to backendApi.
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
  createStudentProfile,
  createStudentRecord,
  assignStudentToClass,
} from '@/lib/api/student-import';

describe('api/student-import', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: {} });
    mockPost.mockResolvedValue({ data: { id: 'new' } });
    mockPatch.mockResolvedValue({});
    mockGetUser.mockResolvedValue({ id: 'u1', email: 'admin@school.com' });
  });

  // ---- User Context ----

  it('getStudentImportContext calls getUser and GET /users/profile, returns user and profile', async () => {
    mockGetUser.mockResolvedValue({ id: 'u1', email: 'admin@school.com' });
    mockGet.mockResolvedValue({ data: { tenant_id: 't1', school_id: 'sc1' } });

    const result = await getStudentImportContext();
    expect(mockGetUser).toHaveBeenCalled();
    expect(mockGet).toHaveBeenCalledWith('/users/profile');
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

  // ---- Reference Data ----

  it('getClassSectionsForStudentImport calls GET /academics/classes/names', async () => {
    const sections = [{ name: '3A' }, { name: '3B' }];
    mockGet.mockResolvedValue({ data: sections });
    const result = await getClassSectionsForStudentImport();
    expect(mockGet).toHaveBeenCalledWith('/academics/classes/names');
    expect(result).toHaveLength(2);
    expect(result[0].name).toBe('3A');
  });

  it('getClassesWithPrograms calls GET /academics/classes', async () => {
    const classes = [{ name: 'Form 2A', program: { name: 'O-Level' } }];
    mockGet.mockResolvedValue({ data: classes });
    const result = await getClassesWithPrograms();
    expect(mockGet).toHaveBeenCalledWith('/academics/classes');
    expect(result[0].program?.name).toBe('O-Level');
  });

  // ---- Duplicate / Lookup Checks ----

  it('checkDuplicateAdmissionNumber calls GET /students/lookup with admissionNumber param', async () => {
    mockGet.mockResolvedValue({ data: { id: 's1' } });
    const result = await checkDuplicateAdmissionNumber('A001');
    expect(mockGet).toHaveBeenCalledWith('/students/lookup', { params: { admissionNumber: 'A001' } });
    expect(result?.id).toBe('s1');
  });

  it('checkDuplicateAdmissionNumber returns null when no duplicate', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await checkDuplicateAdmissionNumber('NEW001');
    expect(result).toBeNull();
  });

  it('getClassSectionByName calls GET /academics/classes/lookup with trimmed name', async () => {
    mockGet.mockResolvedValue({ data: { id: 'cs1' } });
    const result = await getClassSectionByName('  Form 1A  ', 't1');
    expect(mockGet).toHaveBeenCalledWith('/academics/classes/lookup', {
      params: { name: 'Form 1A' },
    });
    expect(result?.id).toBe('cs1');
  });

  // ---- Profile / Record Creation ----

  it('createStudentProfile calls POST /users/profiles and returns id', async () => {
    mockPost.mockResolvedValue({ data: { id: 'p1' } });
    const result = await createStudentProfile({ full_name: 'Jane Doe', email: 'jane@example.com' });
    expect(mockPost).toHaveBeenCalledWith('/users/profiles', expect.objectContaining({ full_name: 'Jane Doe' }));
    expect(result.id).toBe('p1');
  });

  it('createStudentRecord calls POST /students/import', async () => {
    mockPost.mockResolvedValue({});
    await createStudentRecord({
      profile_id: 'p1',
      admission_number: 'A001',
      status: 'active',
    });
    expect(mockPost).toHaveBeenCalledWith('/students/import', expect.objectContaining({ profile_id: 'p1', admission_number: 'A001' }));
  });

  it('assignStudentToClass calls PATCH /students/:id/class with class_id', async () => {
    mockPatch.mockResolvedValue({});
    await assignStudentToClass('p1', 'cs1');
    expect(mockPatch).toHaveBeenCalledWith('/students/p1/class', { class_id: 'cs1' });
  });
});
