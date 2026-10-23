import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: mockGet } }));

const mockWarn = vi.hoisted(() => vi.fn());
vi.mock('@/lib/production-logger', () => ({ prodConsole: { warn: mockWarn } }));

import { fetchKeysetRows, fetchKeysetWalk } from '@/lib/api/analytics-keyset-walk';

const page = (ids: string[], next: string | null) => ({
  data: {
    data: ids.map((id) => ({ id })),
    meta: { limit: 100, hasMore: next !== null, nextCursor: next, mode: 'LIVE_KEYSET' },
  },
});

describe('fetchKeysetRows', () => {
  beforeEach(() => vi.clearAllMocks());

  it('follows nextCursor across pages and keeps caller filters', async () => {
    mockGet
      .mockResolvedValueOnce(page(['a', 'b'], 'c1'))
      .mockResolvedValueOnce(page(['c'], null));
    const rows = await fetchKeysetRows<{ id: string }>('/x', { status: 'new' });
    expect(rows.map((r) => r.id)).toEqual(['a', 'b', 'c']);
    expect(mockGet).toHaveBeenNthCalledWith(1, '/x', { params: { status: 'new', limit: 100 } });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/x', {
      params: { status: 'new', limit: 100, after: 'c1' },
    });
  });

  it('stops after 10 pages even if the server keeps offering a cursor', async () => {
    let n = 0;
    mockGet.mockImplementation(async () => page([`r${n}`], `cursor-${(n += 1)}`));
    const out = await fetchKeysetWalk('/x');
    expect(mockGet).toHaveBeenCalledTimes(10);
    expect(out.rows).toHaveLength(10);
    expect(out.truncated).toBe(true);
  });

  it('logs a truncation instead of dropping rows silently', async () => {
    let n = 0;
    mockGet.mockImplementation(async () => page([`r${n}`], `cursor-${(n += 1)}`));
    expect(await fetchKeysetRows('/x')).toHaveLength(10);
    expect(mockWarn).toHaveBeenCalledWith(expect.stringContaining('/x truncated at 10'));
  });

  it('stops on a repeated cursor rather than looping, keeping collected rows', async () => {
    mockGet
      .mockResolvedValueOnce(page(['a'], 'c1'))
      .mockResolvedValueOnce(page(['b'], 'c1'));
    const out = await fetchKeysetWalk<{ id: string }>('/x');
    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(out.rows.map((r) => r.id)).toEqual(['a', 'b']);
    expect(out.truncated).toBe(true);
  });

  it('flags hasMore with a null cursor as truncated and keeps the rows so far', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        data: [{ id: 'a' }],
        meta: { limit: 100, hasMore: true, nextCursor: null, mode: 'LIVE_KEYSET' },
      },
    });
    const out = await fetchKeysetWalk<{ id: string }>('/x');
    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(out).toEqual({ rows: [{ id: 'a' }], truncated: true });
  });

  it('keeps already collected pages when a later response is a bare array', async () => {
    mockGet
      .mockResolvedValueOnce(page(['a'], 'c1'))
      .mockResolvedValueOnce({ data: [{ id: 'b' }] });
    const out = await fetchKeysetWalk<{ id: string }>('/x');
    expect(out.rows.map((r) => r.id)).toEqual(['a', 'b']);
    expect(out.truncated).toBe(false);
  });

  it('does not warn when the walk completes', async () => {
    mockGet.mockResolvedValueOnce(page(['a'], null));
    await fetchKeysetRows('/x');
    expect(mockWarn).not.toHaveBeenCalled();
  });

  it('de-duplicates ids and passes a legacy bare array through', async () => {
    mockGet.mockResolvedValueOnce(page(['a', 'a'], null));
    expect(await fetchKeysetRows('/x')).toHaveLength(1);
    mockGet.mockResolvedValueOnce({ data: [{ id: 'z' }] });
    expect(await fetchKeysetRows('/x')).toEqual([{ id: 'z' }]);
  });

  it('propagates request failures', async () => {
    const err = new Error('down');
    mockGet.mockRejectedValueOnce(err);
    await expect(fetchKeysetRows('/x')).rejects.toBe(err);
  });
});
