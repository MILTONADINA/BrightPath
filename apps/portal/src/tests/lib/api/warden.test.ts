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

const TENANT = '22222222-2222-2222-2222-222222222222';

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
      const result = await fetchWardenStats(TENANT);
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
      const result = await fetchBoardingHouses(TENANT);
      expect(mockGet).toHaveBeenCalledWith('/boarding/houses');
      expect(result).toHaveLength(2);
      expect(result[0].gender).toBe('male');
    });

    it('returns empty array when no boarding houses', async () => {
      mockGet.mockResolvedValue({ data: [] });
      const result = await fetchBoardingHouses(TENANT);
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
      const result = await fetchPendingAllocations(TENANT);
      expect(mockGet).toHaveBeenCalledWith('/boarding/warden/allocations', {
        params: { status: 'pending' },
      });
      expect(result[0].status).toBe('pending');
    });

    it('propagates read failures instead of reporting no pending requests', async () => {
      const outage = new Error('allocation database unavailable');
      mockGet.mockRejectedValue(outage);

      await expect(fetchPendingAllocations(TENANT)).rejects.toBe(outage);
    });
  });

  describe('approveAllocation', () => {
    it('approves an allocation', async () => {
      const approved = { id: 'al1', status: 'active', tenant_id: 't1', student_id: 'stu-1', boarding_house_id: 'bh1', created_at: '' };
      mockPatch.mockResolvedValue({ data: approved });
      const result = await approveAllocation('al1', true);
      expect(mockPatch).toHaveBeenCalledWith('/boarding/warden/allocations/al1', { status: 'active' });
      expect(result.status).toBe('active');
    });

    it('rejects an allocation', async () => {
      const rejected = { id: 'al1', status: 'rejected', tenant_id: 't1', student_id: 'stu-1', boarding_house_id: 'bh1', created_at: '' };
      mockPatch.mockResolvedValue({ data: rejected });
      const result = await approveAllocation('al1', false);
      expect(mockPatch).toHaveBeenCalledWith('/boarding/warden/allocations/al1', { status: 'rejected' });
      expect(result.status).toBe('rejected');
    });
  });

  describe('createAllocation', () => {
    // R85-xx: takes (tenantId, input) and POSTs to the warden subsystem
    // (/boarding/warden/allocations) with CreateBoardingAllocationDto fields
    // (studentId / boardingHouseId / roomNumber / academicYearId). The previous
    // code POSTed to the dormitory subsystem (/boarding/allocations) and
    // mis-mapped the boarding-house id into the dormitory_rooms-backed `roomId`,
    // producing a 404 'Room not found' on every attempt.
    it('POSTs the CreateBoardingAllocationDto fields to the warden subsystem', async () => {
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
      const result = await createAllocation(TENANT, input);
      const url = mockPost.mock.calls[0][0] as string;
      const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(url).toBe('/boarding/warden/allocations');
      expect(body).toMatchObject({
        studentId: 'stu-1',
        boardingHouseId: 'bh1',
        roomNumber: 'R101',
        academicYearId: 'ay-1',
      });
      // The hostel id must NOT be mis-mapped into the dormitory `roomId` field,
      // and the dormitory-only `bedNumber`/`startDate` keys must be absent.
      expect(body).not.toHaveProperty('roomId');
      expect(body).not.toHaveProperty('bedNumber');
      expect(body).not.toHaveProperty('startDate');
      // The old snake_case keys must be gone too.
      expect(body).not.toHaveProperty('student_id');
      expect(body).not.toHaveProperty('boarding_house_id');
      expect(body).not.toHaveProperty('room_number');
      expect(result.id).toBe('al2');
    });

    it('maps the warden hostel selection to boardingHouseId and omits academicYearId when unset', async () => {
      const input = { studentId: 'stu-2', hostelId: 'bh2', roomNumber: 'R202' };
      mockPost.mockResolvedValue({ data: { id: 'al3' } });
      await createAllocation(TENANT, input);
      const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(body.studentId).toBe('stu-2');
      expect(body.boardingHouseId).toBe('bh2');
      expect(body.roomNumber).toBe('R202');
      expect(body).not.toHaveProperty('academicYearId');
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
      const result = await fetchHostelAttendance(TENANT);
      // R25-08: the leading tenant arg must NOT leak into the limit param.
      expect(mockGet).toHaveBeenCalledWith('/boarding/attendance', { params: { limit: 20 } });
      expect(result[0].status).toBe('present');
    });

    it('fetches attendance with custom limit', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchHostelAttendance(TENANT, 5);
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
    it('propagates a failed stats fetch instead of reporting four zeroes (INV-TRUTH-001)', async () => {
      // This assertion previously pinned the DEFECT: the read swallowed the
      // failure and resolved with a zeroed WardenStats, so an outage rendered
      // "0 hostels / 0 capacity / 0% occupancy / 0 pending requests" for a
      // hostel holding 300 boarders. WardenDashboard.tsx reads this query's
      // `error` and renders an ErrorState, so propagating is what makes the
      // failure visible AS a failure.
      mockGet.mockRejectedValue(new Error('Forbidden'));
      await expect(fetchWardenStats()).rejects.toThrow('Forbidden');
    });

    it('propagates API errors from post', async () => {
      mockPost.mockRejectedValue(new Error('Conflict'));
      await expect(markHostelAttendance('stu-1', '2026-04-09', 'present')).rejects.toThrow('Conflict');
    });
  });
});
