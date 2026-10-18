import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

import {
  fetchCommunicationManagementPage,
  fetchAllCommunicationTemplates,
  fetchAllPendingMessageApprovals,
} from '@/lib/api/communication/list-pages';

describe('communication aggregate pagination', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it('preserves the management cursor for the visible load-more action', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: [{ id: 'communication-50' }],
        meta: { total: 51, limit: 50, hasMore: true, nextCursor: 'communication-page-2' },
      })
      .mockResolvedValueOnce({
        data: [{ id: 'communication-51' }],
        meta: { total: 51, limit: 50, hasMore: false, nextCursor: null },
      });

    const first = await fetchCommunicationManagementPage(50);
    const second = await fetchCommunicationManagementPage(50, first.meta.nextCursor ?? undefined);

    expect(second.data).toEqual([{ id: 'communication-51' }]);
    expect(mockGet).toHaveBeenNthCalledWith(2, '/communications/pages', {
      params: { limit: 50, after: 'communication-page-2' },
    });
  });

  it('returns all 201 uniquely tagged templates beyond the old 200-row cap', async () => {
    mockGet.mockImplementation((_path: string, config: { params: { after?: string } }) => {
      if (!config) throw new Error(`missing config for ${_path}`);
      const start = config.params.after ? Number(config.params.after.split('-').at(-1)) : 0;
      const count = Math.min(100, 201 - start);
      return Promise.resolve({
        data: {
          data: Array.from({ length: count }, (_, index) => ({
            id: `template-${start + index + 1}`,
            template_name: `Template ${start + index + 1}`,
          })),
          meta: {
            total: 201,
            limit: 100,
            hasMore: start + count < 201,
            nextCursor: start + count < 201 ? `after-template-${start + count}` : null,
          },
        },
      });
    });

    const rows = await fetchAllCommunicationTemplates<{ id: string }>();

    expect(rows).toHaveLength(201);
    expect(new Set(rows.map((row) => row.id)).size).toBe(201);
    expect([rows[0].id, rows[99].id, rows[200].id]).toEqual([
      'template-1',
      'template-100',
      'template-201',
    ]);
    expect(mockGet).toHaveBeenCalledTimes(3);
  });

  it('preserves one template page and honours an explicit limit', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'template-only' }],
        meta: { total: 1, limit: 7, hasMore: false, nextCursor: null },
      },
    });

    await expect(fetchAllCommunicationTemplates<{ id: string }>(7)).resolves.toEqual([
      { id: 'template-only' },
    ]);
    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(mockGet).toHaveBeenCalledWith('/communication/templates', {
      params: { limit: 7 },
    });
  });

  it('returns [] for an empty template result', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [],
        meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
      },
    });
    await expect(fetchAllCommunicationTemplates()).resolves.toEqual([]);
    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  it('returns all 101 uniquely tagged pending approvals beyond the old cap', async () => {
    mockGet.mockImplementation((_path: string, config: { params: { after?: string } }) => {
      if (!config) throw new Error(`missing config for ${_path}`);
      const start = config.params.after ? 100 : 0;
      const count = start === 0 ? 100 : 1;
      return Promise.resolve({
        data: {
          data: Array.from({ length: count }, (_, index) => ({
            id: `pending-${start + index + 1}`,
            status: 'pending',
          })),
          meta: {
            total: 101,
            limit: 100,
            hasMore: start === 0,
            nextCursor: start === 0 ? 'after-pending-100' : null,
          },
        },
      });
    });

    const rows = await fetchAllPendingMessageApprovals<{
      id: string;
      status: string;
    }>();

    expect(rows).toHaveLength(101);
    expect(new Set(rows.map((row) => row.id)).size).toBe(101);
    expect([rows[0].id, rows[99].id, rows[100].id]).toEqual([
      'pending-1',
      'pending-100',
      'pending-101',
    ]);
    expect(rows.every((row) => row.status === 'pending')).toBe(true);
    expect(mockGet).toHaveBeenNthCalledWith(1, '/communication/approvals', {
      params: { status: 'pending', limit: 100 },
    });
  });

  it('preserves one pending page and honours an explicit limit', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'pending-only', status: 'pending' }],
        meta: { total: 1, limit: 9, hasMore: false, nextCursor: null },
      },
    });

    await expect(fetchAllPendingMessageApprovals(9)).resolves.toEqual([
      { id: 'pending-only', status: 'pending' },
    ]);
    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(mockGet).toHaveBeenCalledWith('/communication/approvals', {
      params: { status: 'pending', limit: 9 },
    });
  });

  it('returns [] for an empty pending approval result', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [],
        meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
      },
    });
    await expect(fetchAllPendingMessageApprovals()).resolves.toEqual([]);
    expect(mockGet).toHaveBeenCalledTimes(1);
  });
});
