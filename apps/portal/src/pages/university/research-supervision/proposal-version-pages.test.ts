import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get } }));

import { fetchAllProposalVersions } from '@/lib/api/university/research-supervision';

const page = (versions: number[], next: number | null) => ({
  data: {
    items: versions.map((version) => ({ version })),
    limit: 100,
    next_cursor: next,
    pagination: 'LIVE_KEYSET',
  },
});

describe('proposal version pages (keyset on the version number)', () => {
  beforeEach(() => get.mockReset());

  it('follows next_cursor until the last page and sends no offset', async () => {
    get.mockResolvedValueOnce(page([1, 2], 2)).mockResolvedValueOnce(page([3], null));

    const all = await fetchAllProposalVersions('p1');

    expect(all.map((v) => v.version)).toEqual([1, 2, 3]);
    expect(get).toHaveBeenCalledTimes(2);
    expect(get.mock.calls[0][1].params).toEqual({ limit: 100 });
    expect(get.mock.calls[1][1].params).toEqual({ limit: 100, cursor: 2 });
  });
});
