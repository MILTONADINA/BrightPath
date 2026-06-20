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
    it('calls GET /staff/leave/requests without status', async () => {
      await fetchLeaveRequests();
      expect(mockGet).toHaveBeenCalledWith('/staff/leave/requests', {
        params: undefined,
      });
    });

    it('calls GET /staff/leave/requests with status filter', async () => {
      await fetchLeaveRequests('pending');
      expect(mockGet).toHaveBeenCalledWith('/staff/leave/requests', {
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
    it('calls GET /staff/leave/requests/staff/:staffId', async () => {
      await fetchLeaveRequestsByStaff('staff1');
      expect(mockGet).toHaveBeenCalledWith('/staff/leave/requests/staff/staff1');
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
    it('calls POST /staff/leave/requests/:id/approve with no body', async () => {
      mockPost.mockResolvedValue({ data: { id: 'lr1', status: 'approved' } });
      await approveLeaveRequest('lr1', 'manager1');
      // Approver is derived from the JWT server-side; the client sends no body.
      expect(mockPost).toHaveBeenCalledWith('/staff/leave/requests/lr1/approve', {});
    });
  });

  describe('rejectLeaveRequest', () => {
    it('calls POST /staff/leave/requests/:id/reject', async () => {
      mockPost.mockResolvedValue({ data: { id: 'lr1', status: 'rejected' } });
      await rejectLeaveRequest('lr1', 'Insufficient notice');
      expect(mockPost).toHaveBeenCalledWith('/staff/leave/requests/lr1/reject', {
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
