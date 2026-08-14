import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

import {
  fetchScheduleClasses,
  fetchScheduleTeachers,
} from '@/lib/api/scheduling';

describe('scheduling selector pagination', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it('returns every tagged class section across all authoritative pages', async () => {
    mockGet.mockImplementation((_path: string, config?: { params: { after?: string } }) => {
      if (!config) throw new Error(`missing pagination config for ${_path}`);
      const start = config.params.after ? 100 : 0;
      const count = start === 0 ? 100 : 1;
      return Promise.resolve({
        data: {
          data: Array.from({ length: count }, (_, index) => ({
            id: `section-${start + index + 1}`,
            name: `Tagged Section ${start + index + 1}`,
            class_id: `class-${start + index + 1}`,
            grade_level_id: `grade-${start + index + 1}`,
            academic_year_id: 'year-2026',
          })),
          meta: {
            total: 101,
            limit: 100,
            hasMore: start === 0,
            nextCursor: start === 0 ? 'after-section-100' : null,
          },
        },
      });
    });

    const classes = await fetchScheduleClasses();

    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(mockGet).toHaveBeenNthCalledWith(1, '/classes/sections', { params: { limit: 100 } });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/classes/sections', {
      params: { limit: 100, after: 'after-section-100' },
    });
    expect(classes).toHaveLength(101);
    expect([classes[0].id, classes[99].id, classes[100].id]).toEqual([
      'section-1', 'section-100', 'section-101',
    ]);
    expect(classes[100]).toMatchObject({
      class_id: 'class-101',
      grade_level_id: 'grade-101',
      academic_year_id: 'year-2026',
    });
  });

  it('uses staff total metadata when hasMore is absent and preserves the teaching filter', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: {
          data: Array.from({ length: 100 }, (_, index) => ({ id: `teacher-${index + 1}` })),
          meta: { total: 101, page: 1, limit: 100 },
        },
      })
      .mockResolvedValueOnce({
        data: { data: [{ id: 'teacher-101' }], meta: { total: 101, page: 2, limit: 100 } },
      });

    const teachers = await fetchScheduleTeachers();

    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(mockGet).toHaveBeenNthCalledWith(1, '/staff', {
      params: { isTeachingStaff: true, page: 1, limit: 100 },
    });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/staff', {
      params: { isTeachingStaff: true, page: 2, limit: 100 },
    });
    expect(teachers).toHaveLength(101);
    expect([teachers[0].id, teachers[99].id, teachers[100].id]).toEqual([
      'teacher-1', 'teacher-100', 'teacher-101',
    ]);
  });

  it('preserves a complete single-page response without inventing another request', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [
          { id: 'section-a', name: 'Section A' },
          { id: 'section-b', name: 'Section B' },
        ],
        meta: { total: 2, limit: 17, hasMore: false, nextCursor: null },
      },
    });

    const classes = await fetchScheduleClasses(17);

    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(classes).toHaveLength(2);
    expect(classes.map((row) => row.id)).toEqual(['section-a', 'section-b']);
    expect(mockGet).toHaveBeenCalledWith('/classes/sections', { params: { limit: 17 } });
  });

  it('preserves a verified empty final page', async () => {
    mockGet.mockResolvedValue({
      data: { data: [], meta: { total: 0, limit: 100, hasMore: false, nextCursor: null } },
    });

    await expect(fetchScheduleClasses()).resolves.toEqual([]);
    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  it('rejects a non-advancing cursor instead of looping forever', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'section-stuck', name: 'Stuck' }],
        meta: { total: 2, limit: 1, hasMore: true, nextCursor: 'stuck' },
      },
    });

    await expect(fetchScheduleClasses(1)).rejects.toThrow('did not advance its cursor');
    expect(mockGet).toHaveBeenCalledTimes(2);
  });
});
