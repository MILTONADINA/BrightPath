import { beforeEach, describe, expect, it, vi } from 'vitest';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get } }));

import {
  fetchTimetableOptionClasses,
  fetchTimetableOptionSubjects,
  fetchTimetableOptionTeachers,
} from '@/lib/api/scheduling/schedule-options';

describe('timetable scheduling options', () => {
  beforeEach(() => vi.clearAllMocks());

  it('exhausts a 101-subject result and preserves the tagged final option', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      id: `subject-${String(index + 1).padStart(3, '0')}`,
      name: `Middle Subject ${String(index + 1).padStart(3, '0')}`,
    }));
    get
      .mockResolvedValueOnce({
        data: { data: firstPage, meta: { total: 101, limit: 100, hasMore: true, nextCursor: 'subject-100' } },
      })
      .mockResolvedValueOnce({
        data: { data: [{ id: 'subject-101', name: 'Zulu Studies Tagged' }], meta: { total: 101, limit: 100, hasMore: false, nextCursor: null } },
      });

    const result = await fetchTimetableOptionSubjects();

    expect(result).toHaveLength(101);
    expect(result.some((subject) => subject.name === 'Zulu Studies Tagged')).toBe(true);
    expect(get).toHaveBeenNthCalledWith(1, '/timetables/options/subjects', { params: { limit: 100 } });
    expect(get).toHaveBeenNthCalledWith(2, '/timetables/options/subjects', { params: { limit: 100, after: 'subject-100' } });
  });

  it('preserves non-empty class options from the scoped endpoint', async () => {
    get.mockResolvedValue({
      data: { data: [{ id: 'class-tagged', name: 'Form 4 Tagged' }], meta: { hasMore: false } },
    });
    const result = await fetchTimetableOptionClasses();
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('class-tagged');
    expect(get).toHaveBeenCalledWith('/timetables/options/classes', { params: { limit: 100 } });
  });

  it('preserves non-empty teacher options from the minimal endpoint', async () => {
    get.mockResolvedValue({
      data: { data: [{ id: 'staff-tagged', user_id: 'user-tagged', profiles: { full_name: 'Teacher Tagged' } }], meta: { hasMore: false } },
    });
    const result = await fetchTimetableOptionTeachers();
    expect(result).toHaveLength(1);
    expect(result[0].profiles?.full_name).toBe('Teacher Tagged');
    expect(get).toHaveBeenCalledWith('/timetables/options/teachers', { params: { limit: 100 } });
  });

  it('sends normalized server search through every bounded teacher page', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      id: `staff-${String(index + 1).padStart(3, '0')}`,
      profiles: { full_name: `Zulu Teacher ${index + 1}` },
    }));
    get
      .mockResolvedValueOnce({
        data: {
          data: firstPage,
          meta: { total: 101, limit: 100, hasMore: true, nextCursor: 'staff-100' },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [{ id: 'staff-101', profiles: { full_name: 'Zulu Teacher Tagged' } }],
          meta: { total: 101, limit: 100, hasMore: false, nextCursor: null },
        },
      });

    const result = await fetchTimetableOptionTeachers('  Zulu Teacher  ');

    expect(result).toHaveLength(101);
    expect(result.some((teacher) => teacher.id === 'staff-101')).toBe(true);
    expect(get).toHaveBeenNthCalledWith(1, '/timetables/options/teachers', {
      params: { limit: 100, search: 'Zulu Teacher' },
    });
    expect(get).toHaveBeenNthCalledWith(2, '/timetables/options/teachers', {
      params: { limit: 100, search: 'Zulu Teacher', after: 'staff-100' },
    });
  });
});
