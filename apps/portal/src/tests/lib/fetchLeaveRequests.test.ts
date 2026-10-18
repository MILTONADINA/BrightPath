import { describe, it, expect, vi, beforeEach } from 'vitest';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post: vi.fn() } }));

import { fetchLeaveRequests } from '@/lib/api/staff/crud';

describe('fetchLeaveRequests status normalization', () => {
  beforeEach(() => {
    get.mockReset();
    get.mockResolvedValue({ data: [] });
  });

  it("maps the 'all' sentinel to undefined so the backend omits the status filter", async () => {
    await fetchLeaveRequests({ status: 'all' as never });
    expect(get).toHaveBeenCalledWith('/staff/leave/requests', {
      params: { status: undefined, limit: 100, after: undefined },
    });
  });

  it('forwards a concrete status verbatim', async () => {
    await fetchLeaveRequests({ status: 'pending' });
    expect(get).toHaveBeenCalledWith('/staff/leave/requests', {
      params: { status: 'pending', limit: 100, after: undefined },
    });
  });

  it("does not client-filter staff results when status is the 'all' sentinel", async () => {
    get.mockResolvedValue({ data: [{ status: 'pending' }, { status: 'approved' }] });
    const result = await fetchLeaveRequests({ staffId: 's1', status: 'all' as never });
    expect(result).toHaveLength(2);
  });
});
