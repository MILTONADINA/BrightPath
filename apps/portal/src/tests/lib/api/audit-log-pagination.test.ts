import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

import { fetchAllFilteredAuditLogs } from '@/lib/api/platform/audit-log-pages';

describe('platform audit search pagination', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it('returns all 201 unique matches including tagged content beyond the old cap', async () => {
    mockGet.mockImplementation(
      (_path: string, config: { params: { after?: string } }) => {
        const start = config.params.after
          ? Number(config.params.after.split('-').at(-1))
          : 0;
        const count = Math.min(100, 201 - start);
        return Promise.resolve({
          data: {
            data: Array.from({ length: count }, (_, index) => ({
              id: `audit-${start + index + 1}`,
              action: `TAGGED_ACTION_${start + index + 1}`,
            })),
            meta: {
              total: 201,
              limit: 100,
              hasMore: start + count < 201,
              nextCursor:
                start + count < 201 ? `after-audit-${start + count}` : null,
            },
          },
        });
      },
    );

    const rows = await fetchAllFilteredAuditLogs<{
      id: string;
      action: string;
    }>({ search: 'TAGGED' });

    expect(rows).toHaveLength(201);
    expect(new Set(rows.map((row) => row.id)).size).toBe(201);
    expect([rows[0].action, rows[99].action, rows[200].action]).toEqual([
      'TAGGED_ACTION_1',
      'TAGGED_ACTION_100',
      'TAGGED_ACTION_201',
    ]);
    expect(mockGet).toHaveBeenCalledTimes(3);
    expect(mockGet).toHaveBeenNthCalledWith(1, '/platform/audit-logs/search', {
      params: { search: 'TAGGED', limit: 100 },
    });
  });

  it('preserves a single page and honours the caller limit', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'audit-only', action: 'ONLY' }],
        meta: { total: 1, limit: 7, hasMore: false, nextCursor: null },
      },
    });

    await expect(
      fetchAllFilteredAuditLogs<{ id: string; action: string }>(
        { action: 'ONLY' },
        7
      )
    ).resolves.toEqual([{ id: 'audit-only', action: 'ONLY' }]);
    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(mockGet).toHaveBeenCalledWith('/platform/audit-logs/search', {
      params: { action: 'ONLY', limit: 7 },
    });
  });

  it('returns [] for an authoritative empty search result', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [],
        meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
      },
    });

    await expect(fetchAllFilteredAuditLogs({})).resolves.toEqual([]);
    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  it('rejects a repeated cursor rather than running an unbounded export loop', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'audit-stuck', action: 'STUCK' }],
        meta: { total: 2, limit: 1, hasMore: true, nextCursor: 'stuck' },
      },
    });

    await expect(fetchAllFilteredAuditLogs({}, 1)).rejects.toThrow(
      'did not advance its cursor'
    );
    expect(mockGet).toHaveBeenCalledTimes(2);
  });
});
