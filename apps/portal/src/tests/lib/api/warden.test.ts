/**
 * Tests for warden.ts API service layer
 *
 * Mocks backendApi and tests each exported function.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { backendApi } from '@/lib/api/backendApi';
import {
  fetchWardenStats,
  fetchBoardingHouses,
  fetchPendingAllocations,
  approveAllocation,
  createAllocation,
  fetchHostelAttendance,
  markHostelAttendance,
} from '@/lib/api/warden';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);
const mockPatch = vi.mocked(backendApi.patch);

describe('Warden API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================================================================
  // STATS
  // ============================================================================

  describe('fetchWardenStats', () => {
    it('returns warden dashboard stats', async () => {
      const stats = { hostels: 4, capacity: 400, occupancy: 360, pendingRequests: 5 };
      mockGet.mockResolvedValue({ data: stats });
      const result = await fetchWardenStats();
      expect(mockGet).toHaveBeenCalledWith('/boarding/warden/stats');
      expect(result.hostels).toBe(4);
      expect(result.occupancy).toBe(360);
      expect(result.pendingRequests).toBe(5);
    });
  });

  // ============================================================================
  // BOARDING HOUSES
  // ============================================================================

  describe('fetchBoardingHouses', () => {
    it('returns list of boarding houses', async () => {
      const houses = [
        { id: 'bh1', name: 'Sunrise Hostel', capacity: 100, gender: 'male' },
        { id: 'bh2', name: 'Moonrise Hostel', capacity: 80, gender: 'female' },
      ];
      mockGet.mockResolvedValue({ data: houses });
      const result = await fetchBoardingHouses();
      expect(mockGet).toHaveBeenCalledWith('/boarding/houses');
      expect(result).toHaveLength(2);
      expect(result[0].gender).toBe('male');
    });

    it('returns empty array when no boarding houses', async () => {
      mockGet.mockResolvedValue({ data: [] });
      const result = await fetchBoardingHouses();
      expect(result).toEqual([]);
    });
  });

  // ============================================================================
  // ALLOCATIONS
  // ============================================================================

  describe('fetchPendingAllocations', () => {
    it('fetches pending allocations', async () => {
      const allocations = [
        {
          id: 'al1',
          tenant_id: 't1',
          student_id: 'stu-1',
          boarding_house_id: 'bh1',
          status: 'pending' as const,
          created_at: '',
        },
      ];
      mockGet.mockResolvedValue({ data: allocations });
      const result = await fetchPendingAllocations();
      expect(mockGet).toHaveBeenCalledWith('/boarding/allocations', {
        params: { status: 'pending' },
      });
      expect(result[0].status).toBe('pending');
    });
  });

  describe('approveAllocation', () => {
    it('approves an allocation', async () => {
      const approved = { id: 'al1', status: 'active', tenant_id: 't1', student_id: 'stu-1', boarding_house_id: 'bh1', created_at: '' };
      mockPatch.mockResolvedValue({ data: approved });
      const result = await approveAllocation('al1', true);
      expect(mockPatch).toHaveBeenCalledWith('/boarding/allocations/al1', { status: 'active' });
      expect(result.status).toBe('active');
    });

    it('rejects an allocation', async () => {
      const rejected = { id: 'al1', status: 'rejected', tenant_id: 't1', student_id: 'stu-1', boarding_house_id: 'bh1', created_at: '' };
      mockPatch.mockResolvedValue({ data: rejected });
      const result = await approveAllocation('al1', false);
      expect(mockPatch).toHaveBeenCalledWith('/boarding/allocations/al1', { status: 'rejected' });
      expect(result.status).toBe('rejected');
    });
  });

  describe('createAllocation', () => {
    it('creates a new boarding allocation', async () => {
      const input = {
        studentId: 'stu-1',
        hostelId: 'bh1',
        roomNumber: 'R101',
        academicYearId: 'ay-1',
      };
      const created = {
        id: 'al2',
        tenant_id: 't1',
        student_id: 'stu-1',
        boarding_house_id: 'bh1',
        room_number: 'R101',
        status: 'pending' as const,
        created_at: '',
        academic_year_id: 'ay-1',
      };
      mockPost.mockResolvedValue({ data: created });
      const result = await createAllocation(input);
      expect(mockPost).toHaveBeenCalledWith('/boarding/allocations', {
        student_id: 'stu-1',
        boarding_house_id: 'bh1',
        room_number: 'R101',
        academic_year_id: 'ay-1',
      });
      expect(result.room_number).toBe('R101');
      expect(result.status).toBe('pending');
    });

    it('creates allocation without academic year', async () => {
      const input = { studentId: 'stu-2', hostelId: 'bh2', roomNumber: 'R202' };
      const created = {
        id: 'al3',
        tenant_id: 't1',
        student_id: 'stu-2',
        boarding_house_id: 'bh2',
        room_number: 'R202',
        status: 'pending' as const,
        created_at: '',
        academic_year_id: undefined,
      };
      mockPost.mockResolvedValue({ data: created });
      const result = await createAllocation(input);
      expect(mockPost).toHaveBeenCalledWith('/boarding/allocations', {
        student_id: 'stu-2',
        boarding_house_id: 'bh2',
        room_number: 'R202',
        academic_year_id: undefined,
      });
      expect(result.id).toBe('al3');
    });
  });

  // ============================================================================
  // ATTENDANCE
  // ============================================================================

  describe('fetchHostelAttendance', () => {
    it('fetches attendance with default limit', async () => {
      const records = [
        { id: 'att1', student_id: 'stu-1', date: '2026-04-09', status: 'present' as const, marked_at: '', tenant_id: 't1' },
      ];
      mockGet.mockResolvedValue({ data: records });
      const result = await fetchHostelAttendance();
      expect(mockGet).toHaveBeenCalledWith('/boarding/attendance', { params: { limit: 20 } });
      expect(result[0].status).toBe('present');
    });

    it('fetches attendance with custom limit', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchHostelAttendance(5);
      expect(mockGet).toHaveBeenCalledWith('/boarding/attendance', { params: { limit: 5 } });
    });
  });

  describe('markHostelAttendance', () => {
    it('marks student as present', async () => {
      const record = {
        id: 'att2',
        tenant_id: 't1',
        student_id: 'stu-1',
        date: '2026-04-09',
        status: 'present' as const,
        marked_at: '',
      };
      mockPost.mockResolvedValue({ data: record });
      const result = await markHostelAttendance('stu-1', '2026-04-09', 'present');
      expect(mockPost).toHaveBeenCalledWith('/boarding/attendance', {
        student_id: 'stu-1',
        date: '2026-04-09',
        status: 'present',
      });
      expect(result.status).toBe('present');
    });

    it('marks student as absent', async () => {
      const record = {
        id: 'att3',
        tenant_id: 't1',
        student_id: 'stu-2',
        date: '2026-04-09',
        status: 'absent' as const,
        marked_at: '',
      };
      mockPost.mockResolvedValue({ data: record });
      const result = await markHostelAttendance('stu-2', '2026-04-09', 'absent');
      expect(result.status).toBe('absent');
    });

    it('marks student as late', async () => {
      const record = {
        id: 'att4',
        tenant_id: 't1',
        student_id: 'stu-3',
        date: '2026-04-09',
        status: 'late' as const,
        marked_at: '',
      };
      mockPost.mockResolvedValue({ data: record });
      const result = await markHostelAttendance('stu-3', '2026-04-09', 'late');
      expect(result.status).toBe('late');
    });
  });

  // ============================================================================
  // Error propagation
  // ============================================================================

  describe('error propagation', () => {
    it('degrades gracefully on a failed stats fetch (R5-05: empty, no throw)', async () => {
      // Read GETs swallow errors and return the zeroed fallback so the dashboard
      // renders an empty state (e.g. before the warden migration is applied)
      // instead of crashing. Writes still propagate.
      mockGet.mockRejectedValue(new Error('Forbidden'));
      await expect(fetchWardenStats()).resolves.toEqual({
        hostels: 0,
        capacity: 0,
        occupancy: 0,
        pendingRequests: 0,
      });
    });

    it('propagates API errors from post', async () => {
      mockPost.mockRejectedValue(new Error('Conflict'));
      await expect(markHostelAttendance('stu-1', '2026-04-09', 'present')).rejects.toThrow('Conflict');
    });
  });
});
