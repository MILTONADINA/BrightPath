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

    expect(result).toEqual({ success: 1, failed: 1 });
  });
});
