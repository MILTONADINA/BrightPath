import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../backendApi', () => ({
  backendApi: {
    post: vi.fn(),
  },
}));

import { backendApi } from '../backendApi';
import { bulkEnrollWithAuth } from './core';

const mockPost = vi.mocked(backendApi.post);

describe('bulkEnrollWithAuth', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('counts the backend enrolled/failed envelope', async () => {
    mockPost.mockResolvedValueOnce({
      data: {
        enrolled: [{ id: 'enrollment-1' }],
        failed: ['student-2'],
      },
    } as never);

    const result = await bulkEnrollWithAuth(
      ['student-1', 'student-2'],
      'class-1',
      'grade-1',
      'year-1',
    );

    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost).toHaveBeenCalledWith('/enrollments/bulk-students', {
      studentIds: ['student-1', 'student-2'],
      classSectionId: 'class-1',
      gradeLevelId: 'grade-1',
      academicYearId: 'year-1',
    });
    expect(result).toEqual({
      success: 1,
      failed: 1,
      outcomes: [
        { requestedId: 'student-1', status: 'succeeded' },
        { requestedId: 'student-2', status: 'failed', reason: 'Student was not enrolled' },
      ],
    });
  });

  it('fails closed when the response does not identify failed students', async () => {
    mockPost.mockResolvedValueOnce({ data: [{ id: 'enrollment-1' }] } as never);

    await expect(
      bulkEnrollWithAuth(
        ['student-1', 'student-2'],
        'class-1',
        'grade-1',
        'year-1',
      ),
    ).rejects.toThrow('omitted per-student outcomes');
  });
});
