/**
 * Tests for lib/api/offlinePacks.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import {
  fetchOfflinePacks,
  fetchCoursesForPacks,
  fetchDepartmentsForPacks,
  createOfflinePack,
} from '@/lib/api/offlinePacks';

describe('api/offlinePacks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
  });

  // ---- fetchOfflinePacks ----

  it('fetchOfflinePacks calls GET /lms/offline/packs', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: 'p1', name: 'Math Pack', description: 'Grade 5 math', size_bytes: 1024 },
        { id: 'p2', name: 'Science Pack', description: null, size_bytes: null },
      ],
    });
    const result = await fetchOfflinePacks();
    expect(mockGet).toHaveBeenCalledWith('/lms/offline/packs');
    expect(result).toHaveLength(2);
    expect(result[0].name).toBe('Math Pack');
  });

  it('fetchOfflinePacks returns empty array when none exist', async () => {
    mockGet.mockResolvedValue({ data: [] });
    const result = await fetchOfflinePacks();
    expect(result).toEqual([]);
  });

  // ---- fetchCoursesForPacks ----
  // R10-16: must hit the real route /academic/courses (singular) and
  // normalise the backend `course_name` column to `name` for the <Select>.

  it('fetchCoursesForPacks calls the real GET /academic/courses route', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: 'c1', course_name: 'Mathematics' },
        { id: 'c2', course_name: 'Science' },
      ],
    });
    const result = await fetchCoursesForPacks();
    expect(mockGet).toHaveBeenCalledWith('/academic/courses');
    expect(mockGet).not.toHaveBeenCalledWith('/academics/courses');
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ id: 'c1', name: 'Mathematics' });
  });

  it('fetchCoursesForPacks normalises course_name -> name and tolerates a name fallback', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: 'c1', course_name: 'History' },
        { id: 'c2', name: 'Legacy Name' },
        { id: 'c3' },
      ],
    });
    const result = await fetchCoursesForPacks();
    expect(result).toEqual([
      { id: 'c1', name: 'History' },
      { id: 'c2', name: 'Legacy Name' },
      { id: 'c3', name: '' },
    ]);
  });

  it('fetchCoursesForPacks returns [] when backend returns no data', async () => {
    mockGet.mockResolvedValue({ data: undefined });
    const result = await fetchCoursesForPacks();
    expect(result).toEqual([]);
  });

  // ---- fetchDepartmentsForPacks ----
  // R10-16: must hit the real route /departments (no /admin/departments route exists).

  it('fetchDepartmentsForPacks calls the real GET /departments route', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: 'd1', name: 'Sciences' },
        { id: 'd2', name: 'Humanities' },
      ],
    });
    const result = await fetchDepartmentsForPacks();
    expect(mockGet).toHaveBeenCalledWith('/departments');
    expect(mockGet).not.toHaveBeenCalledWith('/admin/departments');
    expect(result).toHaveLength(2);
    expect(result[1].name).toBe('Humanities');
  });

  it('fetchDepartmentsForPacks returns [] when backend returns no data', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await fetchDepartmentsForPacks();
    expect(result).toEqual([]);
  });

  // ---- createOfflinePack ----

  it('createOfflinePack posts to /lms/offline/packs with transformed payload', async () => {
    await createOfflinePack({
      name: 'History Pack',
      description: 'Grade 4 history',
      courseId: 'c1',
      departmentId: 'd1',
    });

    expect(mockPost).toHaveBeenCalledWith(
      '/lms/offline/packs',
      expect.objectContaining({
        name: 'History Pack',
        description: 'Grade 4 history',
        course_id: 'c1',
        department_id: 'd1',
        size_bytes: 0,
      })
    );
  });

  it('createOfflinePack sets course_id and department_id to null when empty strings', async () => {
    await createOfflinePack({
      name: 'General Pack',
      description: 'No course or department',
      courseId: '',
      departmentId: '',
    });

    expect(mockPost).toHaveBeenCalledWith(
      '/lms/offline/packs',
      expect.objectContaining({
        course_id: null,
        department_id: null,
      })
    );
  });

  it('createOfflinePack includes manifest with version 1.0 and empty files', async () => {
    await createOfflinePack({
      name: 'English Pack',
      description: 'Grade 3',
      courseId: 'c2',
      departmentId: '',
    });

    const call = mockPost.mock.calls[0];
    expect(call[1].manifest).toMatchObject({
      version: '1.0',
      files: [],
    });
    expect(call[1].manifest.created_at).toBeDefined();
  });
});
