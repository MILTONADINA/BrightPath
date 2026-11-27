import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

import {
  fetchAllPlanInstances,
  fetchAllTenants,
} from '@/lib/api/financial/subscription-platform-catalog';

describe('platform subscription catalog exhaustion', () => {
  beforeEach(() => vi.clearAllMocks());

  it('walks every authoritative page beyond the former fixed ceiling', async () => {
    const first = Array.from({ length: 100 }, (_, index) => ({
      id: `tenant-${index}`,
      name: `Tenant ${index}`,
    }));
    mockGet
      .mockResolvedValueOnce({
        data: {
          data: first,
          meta: { total: 101, page: 1, limit: 100, hasMore: true },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [{ id: 'tenant-100', name: 'Tenant 100' }],
          meta: { total: 101, page: 2, limit: 100, hasMore: false },
        },
      });

    await expect(fetchAllTenants()).resolves.toHaveLength(101);
    expect(mockGet).toHaveBeenNthCalledWith(2, '/finance/tenants', {
      params: { page: 2, limit: 100 },
    });
  });

  it('rejects a terminal page that contradicts the authoritative total', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        data: [{ id: 'plan-1' }],
        meta: { total: 2, page: 1, limit: 100, hasMore: false },
      },
    });
    await expect(fetchAllPlanInstances()).rejects.toThrow(
      'ended before its authoritative total',
    );
  });

  it('rejects a has-more page that makes no progress', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        data: [],
        meta: { total: 1, page: 1, limit: 100, hasMore: true },
      },
    });
    await expect(fetchAllPlanInstances()).rejects.toThrow(
      'made no pagination progress',
    );
  });

  it('fails closed before materialising a platform catalog above the explicit ceiling', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        data: Array.from({ length: 10_001 }, (_, index) => ({
          id: `plan-${index}`,
        })),
        meta: { total: 10_001, page: 1, limit: 100, hasMore: false },
      },
    });

    await expect(fetchAllPlanInstances()).rejects.toThrow(
      'Platform subscription catalog has more than 10000 matching rows',
    );
  });
});
