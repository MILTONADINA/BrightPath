import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

import { fetchScheduleCreatorEntries } from '@/lib/api/scheduling';

describe('schedule creator entry pagination', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it('returns all 101 uniquely tagged entries, including content beyond the old cap', async () => {
    mockGet.mockImplementation((_path: string, config: { params: { after?: string } }) => {
      if (!config) throw new Error(`missing config for ${_path}`);
      const start = config.params.after ? 100 : 0;
      const count = start === 0 ? 100 : 1;
      return Promise.resolve({
        data: {
          data: Array.from({ length: count }, (_, index) => ({
            id: `entry-${start + index + 1}`,
            day_of_week: 'monday',
            period_number: start + index + 1,
          })),
          meta: {
            total: 101,
            limit: 100,
            hasMore: start === 0,
            nextCursor: start === 0 ? 'after-entry-100' : null,
          },
        },
      });
    });

    const rows = await fetchScheduleCreatorEntries('timetable-1');

    expect(rows).toHaveLength(101);
    expect(new Set(rows.map((row) => row.id)).size).toBe(101);
    expect([rows[0].id, rows[99].id, rows[100].id]).toEqual([
      'entry-1',
      'entry-100',
      'entry-101',
    ]);
    expect(mockGet).toHaveBeenNthCalledWith(1, '/timetables/entries', {
      params: { timetableId: 'timetable-1', limit: 100 },
    });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/timetables/entries', {
      params: { timetableId: 'timetable-1', limit: 100, after: 'after-entry-100' },
    });
  });

  it('preserves a single page and honours the caller page size', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'only-entry', day_of_week: 'friday', period_number: 7 }],
        meta: { total: 1, limit: 7, hasMore: false, nextCursor: null },
      },
    });

    await expect(fetchScheduleCreatorEntries('timetable-1', 7)).resolves.toEqual([
      expect.objectContaining({ id: 'only-entry', period_number: 7 }),
    ]);
    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(mockGet).toHaveBeenCalledWith('/timetables/entries', {
      params: { timetableId: 'timetable-1', limit: 7 },
    });
  });

  it('returns [] for an authoritative empty result', async () => {
    mockGet.mockResolvedValue({
      data: { data: [], meta: { total: 0, limit: 100, hasMore: false, nextCursor: null } },
    });

    await expect(fetchScheduleCreatorEntries('timetable-empty')).resolves.toEqual([]);
    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  it('rejects a repeated cursor rather than issuing an unbounded request loop', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'entry-stuck', day_of_week: 'monday', period_number: 1 }],
        meta: { total: 2, limit: 1, hasMore: true, nextCursor: 'stuck' },
      },
    });

    await expect(fetchScheduleCreatorEntries('timetable-1', 1)).rejects.toThrow(
      'did not advance its cursor',
    );
    expect(mockGet).toHaveBeenCalledTimes(2);
  });
});
