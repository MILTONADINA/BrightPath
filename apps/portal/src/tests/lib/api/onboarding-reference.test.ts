import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

import { getDepartments } from '@/lib/api/onboarding-reference';

describe('api/onboarding-reference', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({
      data: { data: [], meta: { total: 0, page: 1, limit: 100, hasMore: false } },
    });
  });

  it('preserves canonical UUIDs from GET /departments', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [
          { id: '00000000-0000-4000-8000-000000000001', name: 'Sciences' },
          { id: '00000000-0000-4000-8000-000000000002', name: 'Humanities' },
        ],
        meta: { total: 2, page: 1, limit: 100, hasMore: false },
      },
    });

    const result = await getDepartments();

    expect(mockGet).toHaveBeenCalledWith('/departments', {
      params: { schoolId: undefined, page: 1, limit: 100 },
    });
    expect(result).toEqual([
      { id: '00000000-0000-4000-8000-000000000001', name: 'Sciences' },
      { id: '00000000-0000-4000-8000-000000000002', name: 'Humanities' },
    ]);
  });

  it('returns an empty array for an empty response', async () => {
    mockGet.mockResolvedValue({
      data: { data: [], meta: { total: 0, page: 1, limit: 100, hasMore: false } },
    });

    await expect(getDepartments()).resolves.toEqual([]);
  });
});
