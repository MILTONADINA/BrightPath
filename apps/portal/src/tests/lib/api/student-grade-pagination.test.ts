import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

import { fetchStudentGrades } from '@/lib/api/grades';

describe('student grade history pagination', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it('returns all 101 uniquely tagged grades, including content beyond the old cap', async () => {
    mockGet.mockImplementation(
      (_path: string, config: { params: { after?: string } }) => {
        const start = config.params.after ? 100 : 0;
        const count = start === 0 ? 100 : 1;
        return Promise.resolve({
          data: {
            data: Array.from({ length: count }, (_, index) => ({
              id: `grade-${start + index + 1}`,
              subject_id: `subject-${start + index + 1}`,
              marks_obtained: start + index + 1,
              max_marks: 101,
              subjects: {
                id: `subject-${start + index + 1}`,
                name: `Subject ${start + index + 1}`,
              },
            })),
            meta: {
              total: 101,
              limit: 100,
              hasMore: start === 0,
              nextCursor: start === 0 ? 'after-grade-100' : null,
            },
          },
        });
      },
    );

    const rows = await fetchStudentGrades('student-1', 'term-1');

    expect(rows).toHaveLength(101);
    expect(new Set(rows.map((row) => row.id)).size).toBe(101);
    expect([rows[0].id, rows[99].id, rows[100].id]).toEqual([
      'grade-1',
      'grade-100',
      'grade-101',
    ]);
    expect(mockGet).toHaveBeenNthCalledWith(1, '/grades/student/student-1', {
      params: { termId: 'term-1', limit: 100 },
    });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/grades/student/student-1', {
      params: {
        termId: 'term-1',
        limit: 100,
        after: 'after-grade-100',
      },
    });
  });

  it('preserves a single page and honours the caller page size', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [
          {
            id: 'only-grade',
            subject_id: 'subject-only',
            marks_obtained: 88,
            max_marks: 100,
            subjects: { id: 'subject-only', name: 'Only Subject' },
          },
        ],
        meta: { total: 1, limit: 7, hasMore: false, nextCursor: null },
      },
    });

    const rows = await fetchStudentGrades('student-1', undefined, 7);

    expect(rows).toEqual([
      expect.objectContaining({ id: 'only-grade', marks_obtained: 88 }),
    ]);
    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(mockGet).toHaveBeenCalledWith('/grades/student/student-1', {
      params: { termId: undefined, limit: 7 },
    });
  });

  it('returns [] for an authoritative empty result', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [],
        meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
      },
    });

    await expect(fetchStudentGrades('student-empty')).resolves.toEqual([]);
    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  it('rejects a repeated cursor rather than issuing an unbounded request loop', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [
          {
            id: 'grade-stuck',
            subject_id: 'subject-stuck',
            marks_obtained: 50,
            max_marks: 100,
          },
        ],
        meta: { total: 2, limit: 1, hasMore: true, nextCursor: 'stuck' },
      },
    });

    await expect(fetchStudentGrades('student-1', undefined, 1)).rejects.toThrow(
      'did not advance its cursor',
    );
    expect(mockGet).toHaveBeenCalledTimes(2);
  });
});
