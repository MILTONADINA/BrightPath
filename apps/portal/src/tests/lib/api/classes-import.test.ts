/**
 * Tests for lib/api/classes-import.ts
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

// Mock the auth service so getClassImportContext can be tested
vi.mock('@/lib/auth/authService', () => ({
  getUser: vi.fn(),
}));

import { getUser } from '@/lib/auth/authService';
import {
  getClassImportContext,
  getProgramsForClassImport,
  getProgramForClass,
  checkDuplicateClassName,
  getAcademicYearByName,
  getTeacherByEmail,
  createClassSection,
} from '@/lib/api/classes-import';

const mockGetUser = vi.mocked(getUser);

describe('api/classes-import', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: {} });
    mockPost.mockResolvedValue({ data: {} });
  });

  // ---- User Context ----

  it('getClassImportContext throws when not authenticated', async () => {
    mockGetUser.mockResolvedValue(null);
    await expect(getClassImportContext()).rejects.toThrow('Not authenticated');
  });

  it('getClassImportContext throws when no tenant_id in profile', async () => {
    mockGetUser.mockResolvedValue({ id: 'u1', email: 'u@test.com' } as never);
    mockGet.mockResolvedValue({ data: { tenant_id: null } });
    await expect(getClassImportContext()).rejects.toThrow('No tenant found');
  });

  it('getClassImportContext returns user and profile', async () => {
    mockGetUser.mockResolvedValue({ id: 'u1', email: 'u@test.com' } as never);
    mockGet.mockResolvedValue({ data: { tenant_id: 't1', school_id: 'sc1' } });
    const result = await getClassImportContext();
    expect(result.profile.tenant_id).toBe('t1');
    expect(mockGet).toHaveBeenCalledWith('/users/profile');
  });

  // ---- Reference Data ----

  it('getProgramsForClassImport calls GET /academics/programs', async () => {
    mockGet.mockResolvedValue({ data: [{ name: 'Science' }, { name: 'Arts' }] });
    const result = await getProgramsForClassImport();
    expect(mockGet).toHaveBeenCalledWith('/academics/programs');
    expect(result).toHaveLength(2);
    expect(result[0].name).toBe('Science');
  });

  // ---- Lookups ----

  it('getProgramForClass calls GET /academics/programs/lookup with name param', async () => {
    mockGet.mockResolvedValue({ data: { id: 'prog1' } });
    const result = await getProgramForClass('Science', 'sc1');
    expect(mockGet).toHaveBeenCalledWith('/academics/programs/lookup', {
      params: { name: 'Science' },
    });
    expect(result).toEqual({ id: 'prog1' });
  });

  it('getProgramForClass returns null when program not found', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await getProgramForClass('Unknown', null);
    expect(result).toBeNull();
  });

  it('checkDuplicateClassName calls GET /academics/classes/lookup', async () => {
    mockGet.mockResolvedValue({ data: { id: 'cls1' } });
    const result = await checkDuplicateClassName('Class A', 'prog1');
    expect(mockGet).toHaveBeenCalledWith('/academics/classes/lookup', {
      params: { name: 'Class A', programId: 'prog1' },
    });
    expect(result).toEqual({ id: 'cls1' });
  });

  it('getAcademicYearByName calls GET /academics/years/lookup', async () => {
    mockGet.mockResolvedValue({ data: { id: 'ay1' } });
    const result = await getAcademicYearByName('2026/2027', 't1');
    expect(mockGet).toHaveBeenCalledWith('/academics/years/lookup', {
      params: { name: '2026/2027' },
    });
    expect(result).toEqual({ id: 'ay1' });
  });

  it('getTeacherByEmail calls GET /staff/lookup with trimmed email', async () => {
    mockGet.mockResolvedValue({ data: { id: 'teacher1' } });
    const result = await getTeacherByEmail('  teacher@school.ac.ke  ', 't1');
    expect(mockGet).toHaveBeenCalledWith('/staff/lookup', {
      params: { email: 'teacher@school.ac.ke' },
    });
    expect(result).toEqual({ id: 'teacher1' });
  });

  it('getTeacherByEmail returns null when teacher not found', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await getTeacherByEmail('nobody@school.ac.ke', 't1');
    expect(result).toBeNull();
  });

  // ---- Class Creation ----

  it('createClassSection calls POST /academics/classes', async () => {
    mockPost.mockResolvedValue({ data: {} });
    await createClassSection({
      name: 'Class A',
      program_id: 'prog1',
      capacity: 30,
      academic_year_id: 'ay1',
      class_teacher_id: 'teacher1',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/academics/classes',
      expect.objectContaining({ name: 'Class A', program_id: 'prog1' })
    );
  });

  it('createClassSection works with only required fields', async () => {
    mockPost.mockResolvedValue({ data: {} });
    await createClassSection({ name: 'Class B', program_id: 'prog2' });
    expect(mockPost).toHaveBeenCalledWith(
      '/academics/classes',
      expect.objectContaining({ name: 'Class B' })
    );
  });
});
