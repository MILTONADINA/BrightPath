import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

import { fetchClassEnrollmentsForReports } from '@/lib/api/lms/extended';

function enrollment(index: number) {
  return {
    id: `enrollment-${index}`,
    enrollment_date: '2026-01-01',
    status: 'enrolled',
    students: {
      id: `student-${index}`,
      first_name: index === 101 ? 'PAGE TWO' : 'Student',
      last_name: String(index),
      admission_number: `ADM-${index}`,
    },
    class_sections: { id: 'class-1', name: 'Form 4 North' },
  };
}

describe('bulk report roster pagination', () => {
  beforeEach(() => mockGet.mockReset());

  it('returns 101 tagged students including the student beyond the old 100-row cap', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: {
          data: Array.from({ length: 100 }, (_, index) => enrollment(index + 1)),
          meta: { total: 101, page: 1, limit: 100, hasMore: true },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [enrollment(101)],
          meta: { total: 101, page: 2, limit: 100, hasMore: false },
        },
      });

    const roster = await fetchClassEnrollmentsForReports('class-1');

    expect(roster).toHaveLength(101);
    expect(roster[roster.length - 1]).toMatchObject({
      student_id: 'student-101',
      student_name: 'PAGE TWO 101',
      student_number: 'ADM-101',
    });
    expect(mockGet).toHaveBeenNthCalledWith(1, '/enrollments', {
      params: { classSectionId: 'class-1', status: 'enrolled', page: 1, limit: 100 },
    });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/enrollments', {
      params: { classSectionId: 'class-1', status: 'enrolled', page: 2, limit: 100 },
    });
  });

  it('preserves a complete single-page roster', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [enrollment(1), enrollment(2)],
        meta: { total: 2, page: 1, limit: 100, hasMore: false },
      },
    });

    const roster = await fetchClassEnrollmentsForReports('class-1');

    expect(roster.map((row) => row.student_id)).toEqual(['student-1', 'student-2']);
    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  it('preserves a verified empty roster', async () => {
    mockGet.mockResolvedValue({
      data: { data: [], meta: { total: 0, page: 1, limit: 100, hasMore: false } },
    });

    await expect(fetchClassEnrollmentsForReports('class-1')).resolves.toEqual([]);
    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  it('rejects a server that ignores page two instead of looping on page one', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [enrollment(1)],
        meta: { total: 3, page: 1, limit: 1, hasMore: true },
      },
    });

    await expect(fetchClassEnrollmentsForReports('class-1')).rejects.toThrow(
      'returned page 1 while page 2 was requested',
    );
    expect(mockGet).toHaveBeenCalledTimes(2);
  });
});
