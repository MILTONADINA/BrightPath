/**
 * Tests for lib/api/course-import.ts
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

  it('getCourseImportContext calls GET /imports/course/context', async () => {
    mockGet.mockResolvedValue({
      data: {
        user: { id: 'u1', email: 'user@test.com' },
        profile: { tenant_id: 't1', school_id: 'sc1' },
      },
    });
    const result = await getCourseImportContext();
    expect(mockGet).toHaveBeenCalledWith('/imports/course/context');
    expect(result.user.email).toBe('user@test.com');
    expect(result.profile.tenant_id).toBe('t1');
  });

  // ---- Reference Data ----

  it('getProgramsForImport calls GET /imports/course/programs', async () => {
    mockGet.mockResolvedValue({ data: [{ name: 'Computer Science' }, { name: 'Business' }] });
    const result = await getProgramsForImport('t1');
    expect(mockGet).toHaveBeenCalledWith('/imports/course/programs');
    expect(result).toHaveLength(2);
    expect(result[0].name).toBe('Computer Science');
  });

  it('getProgramsForImport returns empty array when data is falsy', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await getProgramsForImport();
    expect(result).toEqual([]);
  });

  it('getDepartmentsForCourseImport calls GET /imports/course/departments', async () => {
    mockGet.mockResolvedValue({
      data: [{ name: 'Mathematics' }, { name: 'Sciences' }],
    });
    const result = await getDepartmentsForCourseImport('t1');
    expect(mockGet).toHaveBeenCalledWith('/imports/course/departments');
    expect(result).toHaveLength(2);
    expect(result[1].name).toBe('Sciences');
  });

  it('getDepartmentsForCourseImport returns empty array when data is falsy', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await getDepartmentsForCourseImport();
    expect(result).toEqual([]);
  });

  // ---- Duplicate / Lookup Checks ----

  it('checkDuplicateCourseCode calls GET /imports/course/check-code with code param', async () => {
    mockGet.mockResolvedValue({ data: { id: 'course1' } });
    const result = await checkDuplicateCourseCode('CS101');
    expect(mockGet).toHaveBeenCalledWith('/imports/course/check-code', {
      params: { code: 'CS101' },
    });
    expect(result).toEqual({ id: 'course1' });
  });

  it('checkDuplicateCourseCode returns null when code is unique', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await checkDuplicateCourseCode('UNIQUE999');
    expect(result).toBeNull();
  });

  it('getProgramByName calls GET /imports/course/program-by-name', async () => {
    mockGet.mockResolvedValue({ data: { id: 'prog1' } });
    const result = await getProgramByName('Computer Science', 't1');
    expect(mockGet).toHaveBeenCalledWith('/imports/course/program-by-name', {
      params: { name: 'Computer Science' },
    });
    expect(result).toEqual({ id: 'prog1' });
  });

  it('getProgramByName returns null when program not found', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await getProgramByName('Nonexistent Program');
    expect(result).toBeNull();
  });

  it('getDepartmentByName calls GET /imports/course/department-by-name', async () => {
    mockGet.mockResolvedValue({ data: { id: 'dept1' } });
    const result = await getDepartmentByName('Mathematics');
    expect(mockGet).toHaveBeenCalledWith('/imports/course/department-by-name', {
      params: { name: 'Mathematics' },
    });
    expect(result).toEqual({ id: 'dept1' });
  });

  it('getDepartmentByName returns null when department not found', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await getDepartmentByName('Unknown Department');
    expect(result).toBeNull();
  });
});
