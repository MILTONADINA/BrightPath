import { afterEach, describe, expect, it, vi } from 'vitest';

const get = vi.fn();
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: (...args: unknown[]) => get(...args) },
}));

import { fetchGrants } from '@/pages/admin/role-grants/grants-api';

function throttled(): Error {
  return Object.assign(new Error('Request failed with status code 429'), {
    isAxiosError: true,
    response: { status: 429, headers: { 'retry-after-short': '1' }, data: {} },
  });
}

const PARAMS = { page: 1, limit: 20, principalId: 'p1', status: 'all' };

/**
 * BP-GRANT-REVOKE-001: the grants table re-reads after each filter change, and a
 * quick run of them met the short-window throttle, which emptied the table so
 * the grant to revoke was not shown (list A run 080130). The read is retried
 * once after the stated wait; a second refusal is still surfaced.
 */
describe('BP-GRANT-REVOKE-001 grant list read under the short throttle', () => {
  afterEach(() => {
    get.mockReset();
    vi.useRealTimers();
  });

  it('retries one short-window 429 and returns the grants', async () => {
    vi.useFakeTimers();
    const list = { data: [{ id: 'g1' }], meta: { total: 1, page: 1, limit: 20, hasMore: false } };
    get.mockRejectedValueOnce(throttled()).mockResolvedValueOnce({ data: list });
    const read = fetchGrants(PARAMS);
    await vi.advanceTimersByTimeAsync(1000);
    await expect(read).resolves.toEqual(list);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('surfaces a second 429 instead of retrying again', async () => {
    vi.useFakeTimers();
    get.mockImplementation(() => Promise.reject(throttled()));
    const read = fetchGrants(PARAMS);
    const settled = expect(read).rejects.toMatchObject({ response: { status: 429 } });
    await vi.advanceTimersByTimeAsync(1000);
    await settled;
    expect(get).toHaveBeenCalledTimes(2);
  });
});
