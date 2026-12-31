/**
 * Tests for lib/api/classes.ts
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
  fetchClasses,
  fetchClassById,
  fetchGradeLevels,
  createClass,
  updateClass,
  deleteClass,
  getClassStudentCount,
  createGradeLevel,
  updateGradeLevel,
  deleteGradeLevel,
  fetchClassSections,
  fetchCoursePageWithRelations,
  fetchCoursesWithRelations,
  deleteCourse,
} from '@/lib/api/classes';

describe('api/classes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({ data: {} });
    mockDelete.mockResolvedValue({});
  });

  // ---- Classes ----

  it('fetchClasses unwraps the paginated { data, meta } envelope and maps student_count from _count', async () => {
    // GET /classes returns a paginated envelope, not a plain array.
    mockGet.mockResolvedValue({
      data: {
        data: [
          {
            id: 'c1',
            name: 'Form 1A',
            grade_level_id: 'gl1',
            academic_year_id: 'ay1',
            is_active: true,
            _count: { student_enrollments: 30 },
          },
        ],
        meta: { total: 1, page: 1, limit: 25, hasMore: false },
      },
    });
    const result = await fetchClasses();
    expect(mockGet).toHaveBeenCalledWith('/classes', {
      params: { academic_year_id: undefined, page: 1, limit: 100 },
    });
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Form 1A');
    expect(result[0].student_count).toBe(30);
  });

  it('fetchClasses still handles a plain-array body (defensive fallback)', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'c1',
          name: 'Form 1A',
          grade_level_id: 'gl1',
          academic_year_id: 'ay1',
          is_active: true,
          _count: { student_enrollments: 30 },
        },
      ],
    });
    const result = await fetchClasses();
    expect(result).toHaveLength(1);
    expect(result[0].student_count).toBe(30);
  });

  it('fetchClasses passes academic_year_id param', async () => {
    mockGet.mockResolvedValue({
      data: { data: [], meta: { total: 0, page: 1, limit: 25, hasMore: false } },
    });
    await fetchClasses('ay1');
    expect(mockGet).toHaveBeenCalledWith('/classes', {
      params: { academic_year_id: 'ay1', page: 1, limit: 100 },
    });
  });

  it('fetchClassById calls GET /classes/:id and maps student_count', async () => {
    mockGet.mockResolvedValue({
      data: {
        id: 'c1',
        name: 'Form 1A',
        grade_level_id: 'gl1',
        academic_year_id: 'ay1',
        is_active: true,
        _count: { student_enrollments: 25 },
      },
    });
    const result = await fetchClassById('c1');
    expect(mockGet).toHaveBeenCalledWith('/classes/c1');
    expect(result.student_count).toBe(25);
  });

  it('fetchGradeLevels calls GET /classes/grade-levels', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'gl1', name: 'Form 1', level: 1 }] });
    const result = await fetchGradeLevels();
    expect(mockGet).toHaveBeenCalledWith('/classes/grade-levels');
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Form 1');
  });

  it('createClass calls POST /classes', async () => {
    mockPost.mockResolvedValue({ data: { id: 'c2', name: 'Form 2B' } });
    const result = await createClass({
      name: 'Form 2B',
      grade_level_id: 'gl2',
      academic_year_id: 'ay1',
    });
    expect(mockPost).toHaveBeenCalledWith('/classes', expect.objectContaining({ name: 'Form 2B' }), { headers: { 'Idempotency-Key': expect.any(String) } });
    expect(result.id).toBe('c2');
  });

  it('updateClass calls PATCH /classes/:id', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'c1', name: 'Form 1B' } });
    const result = await updateClass('c1', { name: 'Form 1B' });
    expect(mockPatch).toHaveBeenCalledWith('/classes/c1', { name: 'Form 1B' });
    expect(result.name).toBe('Form 1B');
  });

  it('deleteClass calls DELETE /classes/:id', async () => {
    await deleteClass('c1');
    expect(mockDelete).toHaveBeenCalledWith('/classes/c1');
  });

  it('getClassStudentCount calls GET /classes/:id/student-count', async () => {
    mockGet.mockResolvedValue({ data: 35 });
    const result = await getClassStudentCount('c1');
    expect(mockGet).toHaveBeenCalledWith('/classes/c1/student-count');
    expect(result).toBe(35);
  });

  // ---- Grade Levels ----

  it('createGradeLevel calls POST /classes/grade-levels', async () => {
    mockPost.mockResolvedValue({ data: { id: 'gl3', name: 'Form 3', level: 3 } });
    const result = await createGradeLevel({ name: 'Form 3', level: 3 });
    expect(mockPost).toHaveBeenCalledWith(
      '/classes/grade-levels',
      expect.objectContaining({ name: 'Form 3', level: 3 })
    );
    expect(result.id).toBe('gl3');
  });

  it('updateGradeLevel calls PATCH /classes/grade-levels/:id', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'gl1', name: 'Form 1 Updated' } });
    await updateGradeLevel('gl1', { name: 'Form 1 Updated' });
    expect(mockPatch).toHaveBeenCalledWith('/classes/grade-levels/gl1', {
      name: 'Form 1 Updated',
    });
  });

  it('deleteGradeLevel calls DELETE /classes/grade-levels/:id', async () => {
    await deleteGradeLevel('gl1');
    expect(mockDelete).toHaveBeenCalledWith('/classes/grade-levels/gl1');
  });

  // ---- Sections & Courses ----

  it('fetchClassSections calls GET /classes/sections', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'sec1', name: 'A' }] });
    const result = await fetchClassSections();
    expect(mockGet).toHaveBeenCalledWith('/classes/sections', {
      params: { limit: 100 },
    });
    expect(result).toHaveLength(1);
  });

  it('fetchCoursesWithRelations calls GET /academic/courses with optional search', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'co1', name: 'Mathematics' }],
        meta: { total: 1, page: 1, limit: 100, hasMore: false },
      },
    });
    const result = await fetchCoursesWithRelations({ search: 'Math' });
    expect(mockGet).toHaveBeenCalledWith('/academic/courses', {
      params: { search: 'Math', page: 1, limit: 100 },
    });
    expect(result).toHaveLength(1);
  });

  it('fetchCoursePageWithRelations preserves authoritative row-101 metadata', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'co101', course_name: 'Advanced Physics', course_code: 'PHY901' }],
        meta: { total: 101, page: 2, limit: 100, hasMore: false },
      },
    });
    const result = await fetchCoursePageWithRelations({
      search: 'physics',
      programId: 'program-1',
      page: 2,
      limit: 100,
    });
    expect(mockGet).toHaveBeenCalledWith('/academic/courses', {
      params: { search: 'physics', program_id: 'program-1', page: 2, limit: 100 },
    });
    expect(result.meta).toEqual({ total: 101, page: 2, limit: 100, hasMore: false });
    expect(result.data[0]).toEqual(
      expect.objectContaining({ id: 'co101', name: 'Advanced Physics', code: 'PHY901' })
    );
  });

  it('fetchCoursesWithRelations omits params when no search', async () => {
    mockGet.mockResolvedValue({
      data: { data: [], meta: { total: 0, page: 1, limit: 100, hasMore: false } },
    });
    await fetchCoursesWithRelations();
    expect(mockGet).toHaveBeenCalledWith('/academic/courses', {
      params: { page: 1, limit: 100 },
    });
  });

  it('fetchCoursesWithRelations unwraps pagination envelope', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'co1', name: 'Mathematics' }],
        meta: { total: 1, page: 1, limit: 100, hasMore: false },
      },
    });
    const result = await fetchCoursesWithRelations();
    expect(result).toHaveLength(1);
    expect((result[0] as { name: string }).name).toBe('Mathematics');
  });

  it('fetchCoursesWithRelations exhausts every authoritative server page', async () => {
    mockGet.mockImplementation((_path: string, config: { params: { page: number } }) => {
      const page = config.params.page;
      return Promise.resolve({
        data: {
          data: [{ id: `co${page}`, name: page === 1 ? 'Mathematics' : 'Physics' }],
          meta: { total: 2, page, limit: 100, hasMore: page === 1 },
        },
      });
    });

    await expect(fetchCoursesWithRelations({ search: 'science' })).resolves.toEqual([
      expect.objectContaining({ id: 'co1', name: 'Mathematics' }),
      expect.objectContaining({ id: 'co2', name: 'Physics' }),
    ]);
    expect(mockGet).toHaveBeenNthCalledWith(2, '/academic/courses', {
      params: { search: 'science', page: 2, limit: 100 },
    });
  });

  it('deleteCourse calls DELETE /academic/courses/:id', async () => {
    await deleteCourse('co1');
    expect(mockDelete).toHaveBeenCalledWith('/academic/courses/co1');
  });
});
