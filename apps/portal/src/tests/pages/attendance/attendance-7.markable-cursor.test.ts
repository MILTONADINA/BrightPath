/**
 * attendance-7 portal reader: listMarkableCohorts follows the cursor of the
 * markable-classes feed to the end instead of reading page one only.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const http = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: http }));

import { listMarkableCohorts } from '@/lib/api/attendance-configured';

describe('listMarkableCohorts', () => {
  beforeEach(() => http.get.mockReset());

  it('reads every cursor page and returns every class with its name', async () => {
    http.get
      .mockResolvedValueOnce({
        data: { data: [{ id: 'c-1', name: 'One' }], meta: { hasMore: true, nextCursor: 'c-1' } },
      })
      .mockResolvedValueOnce({
        data: { data: [{ id: 'c-2', name: 'Two' }], meta: { hasMore: false, nextCursor: null } },
      });

    await expect(listMarkableCohorts()).resolves.toEqual([
      { id: 'c-1', name: 'One' },
      { id: 'c-2', name: 'Two' },
    ]);
    expect(http.get).toHaveBeenNthCalledWith(2, '/attendance/markable-classes', {
      params: { limit: 100, cursor: 'c-1' },
    });
  });

  it('fails instead of truncating when the feed never ends', async () => {
    http.get.mockResolvedValue({
      data: { data: [{ id: 'c' }], meta: { hasMore: true, nextCursor: 'c' } },
    });
    await expect(listMarkableCohorts()).rejects.toThrow(/larger than/);
  });
});
