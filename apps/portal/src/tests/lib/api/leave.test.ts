import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchLeaveRequests,
  fetchLeaveRequestsPage,
  fetchLeaveRequestsByStaff,
  fetchLeaveBalance,
  createLeaveRequest,
  approveLeaveRequest,
  rejectLeaveRequest,
  cancelLeaveRequest,
} from '@/lib/api/leave';

describe('api/leave', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: { data: [], meta: { total: 0, limit: 100, hasMore: false, nextCursor: null } } });
    mockPost.mockResolvedValue({ data: { id: 'lr1' } });
    mockPatch.mockResolvedValue({ data: { id: 'lr1' } });
  });

  describe('fetchLeaveRequests', () => {
    it('calls GET /staff/leave/requests without status', async () => {
      await fetchLeaveRequests();
      expect(mockGet).toHaveBeenCalledWith('/staff/leave/requests', {
        params: { status: undefined, limit: 100, after: undefined },
      });
    });

    it('calls GET /staff/leave/requests with status filter', async () => {
      await fetchLeaveRequests('pending');
      expect(mockGet).toHaveBeenCalledWith('/staff/leave/requests', {
        params: { status: 'pending', limit: 100, after: undefined },
      });
    });

    it('returns leave requests array', async () => {
      mockGet.mockResolvedValue({
        data: { data: [{ id: 'lr1', status: 'pending' }], meta: { total: 1, limit: 100, hasMore: false, nextCursor: null } },
      });
      const result = await fetchLeaveRequests();
      expect(result).toHaveLength(1);
    });

    it('walks the keyset pages until hasMore is false', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: { data: [{ id: 'lr1', status: 'pending' }], meta: { total: 2, limit: 1, hasMore: true, nextCursor: 'c1' } },
        })
        .mockResolvedValueOnce({
          data: { data: [{ id: 'lr2', status: 'approved' }], meta: { total: 2, limit: 1, hasMore: false, nextCursor: null } },
        });
      const result = await fetchLeaveRequests();
      expect(result.map((r) => r.id)).toEqual(['lr1', 'lr2']);
      expect(mockGet).toHaveBeenLastCalledWith('/staff/leave/requests', {
        params: { status: undefined, limit: 100, after: 'c1' },
      });
    });
  });

  describe('fetchLeaveRequestsPage', () => {
    it('returns the {data, meta} page with the cursor to continue from', async () => {
      mockGet.mockResolvedValue({
        data: { data: [{ id: 'lr1', status: 'pending', reason_category: 'HEALTH' }], meta: { total: 3, limit: 100, hasMore: true, nextCursor: 'c1' } },
      });
      const page = await fetchLeaveRequestsPage('pending', 'c0');
      expect(mockGet).toHaveBeenCalledWith('/staff/leave/requests', {
        params: { status: 'pending', limit: 100, after: 'c0' },
      });
      expect(page.data[0].reason_category).toBe('HEALTH');
      expect(page.meta).toEqual({ total: 3, limit: 100, hasMore: true, nextCursor: 'c1' });
    });

    it('refuses a response that is not a page', async () => {
      mockGet.mockResolvedValue({ data: { success: true } });
      await expect(fetchLeaveRequestsPage()).rejects.toThrow('returned no page');
    });
  });

  describe('fetchLeaveRequestsByStaff', () => {
    it('calls GET /staff/leave/requests/staff/:staffId', async () => {
      await fetchLeaveRequestsByStaff('staff1');
      expect(mockGet).toHaveBeenCalledWith('/staff/leave/requests/staff/staff1', {
        params: { limit: 100, after: undefined },
      });
    });
  });

  describe('fetchLeaveBalance', () => {
    it('calls GET /staff/leave/balance/:staffId', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchLeaveBalance('staff1');
      expect(mockGet).toHaveBeenCalledWith('/staff/leave/balance/staff1');
    });
  });

  describe('createLeaveRequest', () => {
    it('calls POST /staff/leave/requests with total_days (never days_requested)', async () => {
      const input = {
        staff_id: 'staff1',
        leave_type: 'annual' as const,
        start_date: '2026-05-01',
        end_date: '2026-05-07',
        total_days: 7,
        reason: 'Vacation',
      };
      await createLeaveRequest(input);
      expect(mockPost).toHaveBeenCalledWith('/staff/leave/requests', input);
      // The backend whitelists total_days and forbidNonWhitelisted 400s on the
      // read-only days_requested key — guard against a regression.
      const [, body] = mockPost.mock.calls[0];
      expect(body).toHaveProperty('total_days', 7);
      expect(body).not.toHaveProperty('days_requested');
    });

    it('returns created leave request', async () => {
      mockPost.mockResolvedValue({ data: { id: 'lr2', status: 'pending' } });
      const result = await createLeaveRequest({
        staff_id: 'staff1',
        leave_type: 'annual',
        start_date: '2026-05-01',
        end_date: '2026-05-07',
        total_days: 7,
        reason: 'Vacation',
      });
      expect(result.id).toBe('lr2');
    });
  });

  describe('approveLeaveRequest', () => {
    it('posts an APPROVED decision with the reviewed version', async () => {
      mockPost.mockResolvedValue({ data: { id: 'lr1', status: 'approved' } });
      await approveLeaveRequest('lr1', 'manager1', undefined, 4);
      expect(mockPost).toHaveBeenCalledWith('/staff/leave/requests/lr1/decisions', {
        decision: 'APPROVED',
        expected_version: 4,
      });
    });

    it('refuses to approve a row that carries no version', async () => {
      mockPost.mockClear();
      await expect(approveLeaveRequest('lr1', 'manager1', undefined, undefined)).rejects.toThrow('no version');
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  describe('rejectLeaveRequest', () => {
    it('posts a REJECTED decision with the reviewed version', async () => {
      mockPost.mockResolvedValue({ data: { id: 'lr1', status: 'rejected' } });
      await rejectLeaveRequest('lr1', 'Insufficient notice', undefined, 4);
      expect(mockPost).toHaveBeenCalledWith('/staff/leave/requests/lr1/decisions', {
        decision: 'REJECTED',
        expected_version: 4,
        reason: 'Insufficient notice',
      });
    });
  });

  describe('cancelLeaveRequest', () => {
    it('calls POST /staff/leave/requests/:id/cancel', async () => {
      mockPost.mockResolvedValue({ data: { id: 'lr1', status: 'cancelled' } });
      await cancelLeaveRequest('lr1');
      expect(mockPost).toHaveBeenCalledWith('/staff/leave/requests/lr1/cancel', {});
    });
  });
});
