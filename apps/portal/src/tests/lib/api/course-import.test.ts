/**
 * Tests for lib/api/course-import.ts
 *
 * The helpers are repointed onto live academic routes (no /imports/course/*
 * controller exists): /auth/context, /academic/programs, /departments,
 * /academic/courses.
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
  getCourseImportContext,
  getProgramsForImport,
  getDepartmentsForCourseImport,
  checkDuplicateCourseCode,
  getProgramByName,
  getDepartmentByName,
} from '@/lib/api/course-import';

describe('api/course-import', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: {} });
    mockPost.mockResolvedValue({ data: {} });
  });

  // ---- User Context ----

  it('getCourseImportContext calls GET /auth/context and maps tenantId', async () => {
    mockGet.mockResolvedValue({ data: { tenantId: 't1' } });
    const result = await getCourseImportContext();
    expect(mockGet).toHaveBeenCalledWith('/auth/context');
    expect(result.profile.tenant_id).toBe('t1');
    expect(result.profile.school_id).toBeNull();
  });

  it('getCourseImportContext defaults tenant_id to empty string', async () => {
    mockGet.mockResolvedValue({ data: { tenantId: null } });
    const result = await getCourseImportContext();
    expect(result.profile.tenant_id).toBe('');
  });

  // ---- Reference Data ----

  it('getProgramsForImport calls GET /academic/programs and maps program_name', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: 'p1', program_name: 'Computer Science' },
        { id: 'p2', program_name: 'Business' },
      ],
    });
    const result = await getProgramsForImport('t1');
    expect(mockGet).toHaveBeenCalledWith('/academic/programs');
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ id: 'p1', name: 'Computer Science' });
  });

  it('getProgramsForImport returns empty array when data is falsy', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await getProgramsForImport();
    expect(result).toEqual([]);
  });

  it('getDepartmentsForCourseImport calls GET /departments', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: 'd1', name: 'Mathematics' },
        { id: 'd2', name: 'Sciences' },
      ],
    });
    const result = await getDepartmentsForCourseImport('t1');
    expect(mockGet).toHaveBeenCalledWith('/departments');
    expect(result).toHaveLength(2);
    expect(result[1]).toEqual({ id: 'd2', name: 'Sciences' });
  });

  it('getDepartmentsForCourseImport returns empty array when data is falsy', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await getDepartmentsForCourseImport();
    expect(result).toEqual([]);
  });

  // ---- Duplicate / Lookup Checks ----

  it('checkDuplicateCourseCode matches an existing course_code via GET /academic/courses', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'course1', course_code: 'CS101' }],
    });
    const result = await checkDuplicateCourseCode('cs101');
    expect(mockGet).toHaveBeenCalledWith('/academic/courses');
    expect(result).toEqual({ id: 'course1' });
  });

  it('checkDuplicateCourseCode returns null when code is unique', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'c1', course_code: 'OTHER' }] });
    const result = await checkDuplicateCourseCode('UNIQUE999');
    expect(result).toBeNull();
  });

  it('getProgramByName matches program_name via GET /academic/programs', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'prog1', program_name: 'Computer Science' }],
    });
    const result = await getProgramByName('computer science', 't1');
    expect(mockGet).toHaveBeenCalledWith('/academic/programs');
    expect(result).toEqual({ id: 'prog1' });
  });

  it('getProgramByName returns null when program not found', async () => {
    mockGet.mockResolvedValue({ data: [] });
    const result = await getProgramByName('Nonexistent Program');
    expect(result).toBeNull();
  });

  it('getDepartmentByName matches name via GET /departments', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'dept1', name: 'Mathematics' }] });
    const result = await getDepartmentByName('mathematics');
    expect(mockGet).toHaveBeenCalledWith('/departments');
    expect(result).toEqual({ id: 'dept1' });
  });

  it('getDepartmentByName returns null when department not found', async () => {
    mockGet.mockResolvedValue({ data: [] });
    const result = await getDepartmentByName('Unknown Department');
    expect(result).toBeNull();
  });
});
