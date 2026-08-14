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

  it('returns every tagged class across all authoritative pages', async () => {
    mockGet.mockImplementation((_path: string, config?: { params: { page: number } }) => {
      if (!config) throw new Error(`missing pagination config for ${_path}`);
      const page = config.params.page;
      const start = (page - 1) * 100;
      const count = page < 3 ? 100 : 1;
      return Promise.resolve({
        data: {
          data: Array.from({ length: count }, (_, index) => ({
            id: `class-${start + index + 1}`,
            name: `Tagged Class ${start + index + 1}`,
          })),
          meta: { total: 201, page, limit: 100, hasMore: page < 3 },
        },
      });
    });

    const classes = await fetchScheduleClasses();

    expect(mockGet).toHaveBeenCalledTimes(3);
    expect(mockGet).toHaveBeenNthCalledWith(1, '/classes', { params: { page: 1, limit: 100 } });
    expect(mockGet).toHaveBeenNthCalledWith(3, '/classes', { params: { page: 3, limit: 100 } });
    expect(classes).toHaveLength(201);
    expect([classes[0].id, classes[99].id, classes[100].id, classes[200].id]).toEqual([
      'class-1', 'class-100', 'class-101', 'class-201',
    ]);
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

  it('preserves a complete legacy array without inventing another request', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: 'legacy-class-a', name: 'Legacy A' },
        { id: 'legacy-class-b', name: 'Legacy B' },
      ],
    });

    const classes = await fetchScheduleClasses();

    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(classes).toHaveLength(2);
    expect(classes.map((row) => row.id)).toEqual(['legacy-class-a', 'legacy-class-b']);
  });

  it('preserves a verified empty final page', async () => {
    mockGet.mockResolvedValue({
      data: { data: [], meta: { total: 0, page: 1, limit: 100, hasMore: false } },
    });

    await expect(fetchScheduleClasses()).resolves.toEqual([]);
    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  it('rejects contradictory pagination instead of looping or truncating', async () => {
    mockGet.mockResolvedValue({
      data: { data: [], meta: { total: 101, page: 1, limit: 100, hasMore: true } },
    });

    await expect(fetchScheduleClasses()).rejects.toThrow('claimed more rows');
    expect(mockGet).toHaveBeenCalledTimes(1);
  });
});
