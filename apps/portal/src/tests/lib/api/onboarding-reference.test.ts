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
    mockGet.mockResolvedValue({ data: [] });
  });

  it('preserves canonical UUIDs from GET /departments', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: '00000000-0000-4000-8000-000000000001', name: 'Sciences' },
        { id: '00000000-0000-4000-8000-000000000002', name: 'Humanities' },
      ],
    });

    const result = await getDepartments();

    expect(mockGet).toHaveBeenCalledWith('/departments');
    expect(result).toEqual([
      { id: '00000000-0000-4000-8000-000000000001', name: 'Sciences' },
      { id: '00000000-0000-4000-8000-000000000002', name: 'Humanities' },
    ]);
  });

  it('returns an empty array for an empty response', async () => {
    mockGet.mockResolvedValue({ data: null });

    await expect(getDepartments()).resolves.toEqual([]);
  });
});
