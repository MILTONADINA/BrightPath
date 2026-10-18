/**
 * Tests for lib/api/course-import.ts
 *
 * The helpers are repointed onto live academic routes (no /imports/course/*
 * controller exists): /auth/context, /academic/programs, /academic/courses.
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
  checkDuplicateCourseCode,
  getProgramByName,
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

  it('getProgramsForImport calls the paginated program route and maps program_name', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [
          { id: 'p1', program_name: 'Computer Science' },
          { id: 'p2', program_name: 'Business' },
        ],
        meta: { total: 2, page: 1, limit: 100, hasMore: false },
      },
    });
    const result = await getProgramsForImport('t1');
    expect(mockGet).toHaveBeenCalledWith('/academic/program-pages', {
      params: { page: 1, limit: 100 },
    });
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ id: 'p1', name: 'Computer Science' });
  });

  it('getProgramsForImport returns an empty authoritative page', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [],
        meta: { total: 0, page: 1, limit: 100, hasMore: false },
      },
    });
    const result = await getProgramsForImport();
    expect(result).toEqual([]);
  });

  // ---- Duplicate / Lookup Checks ----

  it('checkDuplicateCourseCode matches an existing course_code via GET /academic/courses', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'course1', course_code: 'CS101' }],
        meta: { total: 1, page: 1, limit: 100, hasMore: false },
      },
    });
    const result = await checkDuplicateCourseCode('cs101');
    expect(mockGet).toHaveBeenCalledWith('/academic/courses', {
      params: { search: 'cs101', page: 1, limit: 100 },
    });
    expect(result).toEqual({ id: 'course1' });
  });

  it('checkDuplicateCourseCode returns null when code is unique', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'c1', course_code: 'OTHER' }],
        meta: { total: 1, page: 1, limit: 100, hasMore: false },
      },
    });
    const result = await checkDuplicateCourseCode('UNIQUE999');
    expect(result).toBeNull();
  });

  it('getProgramByName matches program_name via GET /academic/programs', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'prog1', program_name: 'Computer Science' }],
        meta: { total: 1, page: 1, limit: 100, hasMore: false },
      },
    });
    const result = await getProgramByName('computer science', 't1');
    expect(mockGet).toHaveBeenCalledWith('/academic/program-pages', {
      params: { page: 1, limit: 100 },
    });
    expect(result).toEqual({ id: 'prog1' });
  });

  it('getProgramByName returns null when program not found', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [],
        meta: { total: 0, page: 1, limit: 100, hasMore: false },
      },
    });
    const result = await getProgramByName('Nonexistent Program');
    expect(result).toBeNull();
  });

  it('finds a program that exists only on page two', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: {
          data: [{ id: 'p100', program_name: 'Accounting' }],
          meta: { total: 101, page: 1, limit: 100, hasMore: true },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [{ id: 'p101', program_name: 'Zoology' }],
          meta: { total: 101, page: 2, limit: 100, hasMore: false },
        },
      });

    await expect(getProgramByName('Zoology')).resolves.toEqual({ id: 'p101' });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/academic/program-pages', {
      params: { page: 2, limit: 100 },
    });
  });
});
