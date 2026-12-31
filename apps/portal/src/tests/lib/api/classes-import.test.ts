/**
 * Tests for lib/api/classes-import.ts
 *
 * All calls target REAL routed backend endpoints (R10-14, R10-15):
 *   /users/me/profile, /academic/grade-levels, /academic/years, /classes,
 *   /staff, POST /classes. There is no /academics/* (plural) or /lookup route.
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

const onePageClasses = (rows: Array<{ id: string; name: string }>) => ({
  data: { data: rows, meta: { hasMore: false } },
});

describe('api/classes-import', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: {} });
    mockPost.mockResolvedValue({ data: {} });
  });

  // ---- User Context (R10-14) ----

  it('getClassImportContext throws when not authenticated', async () => {
    mockGetUser.mockResolvedValue(null);
    await expect(getClassImportContext()).rejects.toThrow('Not authenticated');
  });

  it('getClassImportContext throws when no tenant_id in profile', async () => {
    mockGetUser.mockResolvedValue({ id: 'u1', email: 'u@test.com' } as never);
    mockGet.mockResolvedValue({ data: { tenant_id: null } });
    await expect(getClassImportContext()).rejects.toThrow('No tenant found');
  });

  it('getClassImportContext returns user + profile from /users/me/profile', async () => {
    mockGetUser.mockResolvedValue({ id: 'u1', email: 'u@test.com' } as never);
    mockGet.mockResolvedValue({
      data: { tenant_id: 't1', school_id: 'sc1', organization_id: 'org1' },
    });
    const result = await getClassImportContext();
    expect(result.profile.tenant_id).toBe('t1');
    expect(result.profile.organization_id).toBe('org1');
    expect(mockGet).toHaveBeenCalledWith('/users/me/profile');
  });

  // ---- Reference Data (R10-15: routed grade-levels) ----

  it('getProgramsForClassImport calls GET /academic/grade-levels', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'g1', name: 'Form 1' }, { id: 'g2', name: 'Form 2' }] });
    const result = await getProgramsForClassImport();
    expect(mockGet).toHaveBeenCalledWith('/academic/grade-levels', {
      params: { limit: 100, after: undefined },
    });
    expect(result).toEqual([{ name: 'Form 1' }, { name: 'Form 2' }]);
  });

  // ---- Lookups ----

  it('getProgramForClass resolves a grade level id by name (case-insensitive)', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'g1', name: 'Form 1', organization_id: 'org1' }],
    });
    const result = await getProgramForClass('  form 1 ', 'org1');
    expect(mockGet).toHaveBeenCalledWith('/academic/grade-levels', {
      params: { limit: 100, after: undefined },
    });
    expect(result).toEqual({ id: 'g1' });
  });

  it('does not resolve a same-named grade level from another organization', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: 'g-other', name: 'Form 1', organization_id: 'org-other' },
        { id: 'g-own', name: 'Form 1', organization_id: 'org1' },
      ],
    });

    await expect(getProgramForClass('Form 1', 'org1')).resolves.toEqual({ id: 'g-own' });
  });

  it('getProgramForClass returns null when grade level not found', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'g1', name: 'Form 1' }] });
    const result = await getProgramForClass('Unknown', null);
    expect(result).toBeNull();
  });

  it('checkDuplicateClassName matches an existing class name from GET /classes', async () => {
    mockGet.mockResolvedValue(onePageClasses([{ id: 'cls1', name: 'Class A' }]));
    const result = await checkDuplicateClassName('class a', 'prog1');
    expect(mockGet).toHaveBeenCalledWith('/classes', { params: { page: 1, limit: 100 } });
    expect(result).toEqual({ id: 'cls1' });
  });

  it('checkDuplicateClassName returns null when name is unused', async () => {
    mockGet.mockResolvedValue(onePageClasses([{ id: 'cls1', name: 'Class A' }]));
    const result = await checkDuplicateClassName('Class Z', 'prog1');
    expect(result).toBeNull();
  });

  it('fails closed instead of treating the class import guard as a complete list', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: Array.from({ length: 10_001 }, (_, index) => ({
          id: `class-${index}`,
          name: `Class ${index}`,
        })),
        meta: { hasMore: false },
      },
    });

    await expect(checkDuplicateClassName('Class Z', 'program-1')).rejects.toThrow(
      'Class import reference list has more than 10000 matching rows',
    );
  });

  it('getAcademicYearByName resolves an id from GET /academic/years', async () => {
    mockGet.mockResolvedValue({ data: { data: [{ id: 'ay1', name: '2026/2027' }], meta: { total: 1, limit: 100, hasMore: false, nextCursor: null } } });
    const result = await getAcademicYearByName(' 2026/2027 ', 't1');
    expect(mockGet).toHaveBeenCalledWith('/academic/years', { params: { limit: 100 } });
    expect(result).toEqual({ id: 'ay1' });
  });

  it('getAcademicYearByName returns null when year not found', async () => {
    mockGet.mockResolvedValue({ data: { data: [], meta: { total: 0, limit: 100, hasMore: false, nextCursor: null } } });
    const result = await getAcademicYearByName('1999/2000', 't1');
    expect(result).toBeNull();
  });

  it('getTeacherByEmail resolves a staff id via GET /staff?search=', async () => {
    mockGet.mockResolvedValue({
      data: { data: [{ id: 'teacher1', email: 'teacher@school.ac.ke' }] },
    });
    const result = await getTeacherByEmail('  Teacher@School.ac.ke  ', 't1');
    expect(mockGet).toHaveBeenCalledWith('/staff', {
      params: { search: 'teacher@school.ac.ke', limit: 25 },
    });
    expect(result).toEqual({ id: 'teacher1' });
  });

  it('getTeacherByEmail returns null when teacher not found', async () => {
    mockGet.mockResolvedValue({ data: { data: [] } });
    const result = await getTeacherByEmail('nobody@school.ac.ke', 't1');
    expect(result).toBeNull();
  });

  // ---- Class Creation (routed CreateClassDto shape) ----

  it('createClassSection posts the backend DTO shape (grade_level_id/organization_id)', async () => {
    mockPost.mockResolvedValue({ data: {} });
    await createClassSection({
      name: 'Class A',
      program_id: 'g1',
      organization_id: 'org1',
      academic_year_id: 'ay1',
      capacity: 30,
      class_teacher_id: 'teacher1',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/classes',
      expect.objectContaining({
        name: 'Class A',
        grade_level_id: 'g1',
        organization_id: 'org1',
        academic_year_id: 'ay1',
        capacity: 30,
        class_teacher_id: 'teacher1',
      }), { headers: { 'Idempotency-Key': expect.any(String) } });
    // the wizard's program_id must NOT leak through as a raw field
    const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
    expect(body).not.toHaveProperty('program_id');
    expect(body).not.toHaveProperty('tenant_id');
  });
});
