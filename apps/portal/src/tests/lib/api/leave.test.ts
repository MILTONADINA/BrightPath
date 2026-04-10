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
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'lr1' } });
    mockPatch.mockResolvedValue({ data: { id: 'lr1' } });
  });

  describe('fetchLeaveRequests', () => {
    it('calls GET /university/leave-requests without status', async () => {
      await fetchLeaveRequests();
      expect(mockGet).toHaveBeenCalledWith('/university/leave-requests', {
        params: undefined,
      });
    });

    it('calls GET /university/leave-requests with status filter', async () => {
      await fetchLeaveRequests('pending');
      expect(mockGet).toHaveBeenCalledWith('/university/leave-requests', {
        params: { status: 'pending' },
      });
    });

    it('returns leave requests array', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'lr1', status: 'pending' }] });
      const result = await fetchLeaveRequests();
      expect(result).toHaveLength(1);
    });
  });

  describe('fetchLeaveRequestsByStaff', () => {
    it('calls GET /university/leave-requests with staffId', async () => {
      await fetchLeaveRequestsByStaff('staff1');
      expect(mockGet).toHaveBeenCalledWith('/university/leave-requests', {
        params: { staffId: 'staff1' },
      });
    });
  });

  describe('fetchLeaveBalance', () => {
    it('calls GET /university/leave-balances/:staffId', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchLeaveBalance('staff1');
      expect(mockGet).toHaveBeenCalledWith('/university/leave-balances/staff1');
    });
  });

  describe('createLeaveRequest', () => {
    it('calls POST /university/leave-requests', async () => {
      const input = {
        staff_id: 'staff1',
        leave_type: 'annual' as const,
        start_date: '2026-05-01',
        end_date: '2026-05-07',
        days_requested: 7,
        reason: 'Vacation',
      };
      await createLeaveRequest(input);
      expect(mockPost).toHaveBeenCalledWith('/university/leave-requests', input);
    });

    it('returns created leave request', async () => {
      mockPost.mockResolvedValue({ data: { id: 'lr2', status: 'pending' } });
      const result = await createLeaveRequest({
        staff_id: 'staff1',
        leave_type: 'annual',
        start_date: '2026-05-01',
        end_date: '2026-05-07',
        days_requested: 7,
        reason: 'Vacation',
      });
      expect(result.id).toBe('lr2');
    });
  });

  describe('approveLeaveRequest', () => {
    it('calls PATCH /university/leave-requests/:id/approve', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'lr1', status: 'approved' } });
      await approveLeaveRequest('lr1', 'manager1');
      expect(mockPatch).toHaveBeenCalledWith('/university/leave-requests/lr1/approve', {
        approvedBy: 'manager1',
      });
    });
  });

  describe('rejectLeaveRequest', () => {
    it('calls PATCH /university/leave-requests/:id/reject', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'lr1', status: 'rejected' } });
      await rejectLeaveRequest('lr1', 'Insufficient notice');
      expect(mockPatch).toHaveBeenCalledWith('/university/leave-requests/lr1/reject', {
        reason: 'Insufficient notice',
      });
    });
  });

  describe('cancelLeaveRequest', () => {
    it('calls PATCH /university/leave-requests/:id/cancel', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'lr1', status: 'cancelled' } });
      await cancelLeaveRequest('lr1');
      expect(mockPatch).toHaveBeenCalledWith('/university/leave-requests/lr1/cancel', {});
    });
  });
});
