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
  fetchMatronStats,
  fetchDormitories,
  fetchWelfareRecords,
  updateWelfareStatus,
  createWelfareRecord,
  fetchBoardingStudents,
} from '@/lib/api/matron';

describe('api/matron', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'wr1' } });
    mockPatch.mockResolvedValue({ data: { id: 'wr1', status: 'in_progress' } });
  });

  const TENANT = '11111111-1111-1111-1111-111111111111';

  describe('fetchMatronStats', () => {
    it('calls GET /boarding/stats', async () => {
      mockGet.mockResolvedValue({
        data: { totalDormitories: 4, occupiedBeds: 120, pendingExeats: 3 },
      });
      await fetchMatronStats(TENANT);
      expect(mockGet).toHaveBeenCalledWith('/boarding/stats');
    });

    // R25-05/R25-10: the "Boarding Students" stat reads the real backend field
    // `occupiedBeds`, not the nonexistent `totalAllocations`. A response carrying
    // only the real fields must produce a non-zero count.
    it('maps the real occupiedBeds field to the boarding-students stat', async () => {
      mockGet.mockResolvedValue({
        data: { totalDormitories: 4, occupiedBeds: 120, pendingExeats: 3 },
      });
      const result = await fetchMatronStats(TENANT);
      expect(result.dormitories).toBe(4);
      expect(result.students).toBe(120);
      expect(result.welfareIssues).toBe(3);
      expect(result.incidents).toBeNull();
    });

    it('does NOT read the nonexistent totalAllocations field', async () => {
      // A backend response with the real shape (no totalAllocations) must not
      // collapse the boarding-students count to 0.
      mockGet.mockResolvedValue({
        data: {
          totalDormitories: 2,
          totalRooms: 10,
          totalCapacity: 200,
          occupiedBeds: 175,
          availableBeds: 25,
          occupancyRate: 87.5,
          pendingExeats: 1,
          studentsOnExeat: 4,
        },
      });
      const result = await fetchMatronStats(TENANT);
      expect(result.students).toBe(175);
      expect(result.students).not.toBe(0);
    });

    it('defaults to 0 for missing fields', async () => {
      mockGet.mockResolvedValue({ data: {} });
      const result = await fetchMatronStats(TENANT);
      expect(result.dormitories).toBe(0);
      expect(result.students).toBe(0);
      expect(result.welfareIssues).toBe(0);
    });
  });

  describe('fetchDormitories', () => {
    it('calls GET /boarding/dormitories', async () => {
      await fetchDormitories(TENANT);
      expect(mockGet).toHaveBeenCalledWith('/boarding/dormitories');
    });

    it('returns dormitory array', async () => {
      mockGet.mockResolvedValue({
        data: [
          {
            id: 'dorm1',
            name: 'Block A',
            capacity: 50,
            gender_restriction: 'male',
            _count: { bed_allocations: 30 },
          },
        ],
      });
      const result = await fetchDormitories(TENANT);
      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Block A');
      // R25-10: the real occupancy lives in _count.bed_allocations.
      expect(result[0]._count?.bed_allocations).toBe(30);
      expect(result[0].gender_restriction).toBe('male');
    });
  });

  describe('fetchWelfareRecords', () => {
    it('calls GET /boarding/leave-requests with default limit (tenant arg ignored)', async () => {
      await fetchWelfareRecords(TENANT);
      // R25-09: the leading tenant arg must NOT leak into the limit query param.
      expect(mockGet).toHaveBeenCalledWith('/boarding/leave-requests', { params: { limit: 20 } });
    });

    it('passes custom limit', async () => {
      await fetchWelfareRecords(TENANT, 5);
      expect(mockGet).toHaveBeenCalledWith('/boarding/leave-requests', { params: { limit: 5 } });
    });

    it('returns records array', async () => {
      mockGet.mockResolvedValue({
        data: [{ id: 'wr1', destination: 'health', reason: 'Fever', status: 'pending' }],
      });
      const result = await fetchWelfareRecords(TENANT);
      expect(result).toHaveLength(1);
    });

    // The raw exeat rows carry destination/reason/exeat-status, NOT the
    // WelfareRecord type/description/welfare-status the Dashboard renders. The
    // mapper must surface type<-destination, description<-reason, default
    // priority, and translate the status vocabulary.
    it('maps an exeat row to the WelfareRecord shape', async () => {
      mockGet.mockResolvedValue({
        data: [
          {
            id: 'wr1',
            student_id: 'stu-1',
            destination: 'health',
            reason: 'Persistent fever',
            status: 'pending',
            created_at: '2026-07-01T00:00:00.000Z',
            students: { first_name: 'Ama', last_name: 'Boateng' },
          },
        ],
      });
      const [rec] = await fetchWelfareRecords(TENANT);
      expect(rec.type).toBe('health');
      expect(rec.description).toBe('Persistent fever');
      expect(rec.priority).toBeNull();
      expect(rec.students?.first_name).toBe('Ama');
      // pending is an OUTSTANDING request → must gate the Resolve button on.
      expect(rec.status).toBe('open');
    });

    // The Resolve button only renders for status==='open'; the exeat status is
    // never literally 'open', so an unmapped row would mislabel every issue.
    it('translates the exeat status vocabulary to the welfare one', async () => {
      mockGet.mockResolvedValue({
        data: [
          { id: 'a', destination: 'x', reason: 'r', status: 'pending' },
          { id: 'b', destination: 'x', reason: 'r', status: 'approved' },
          { id: 'c', destination: 'x', reason: 'r', status: 'returned' },
          { id: 'd', destination: 'x', reason: 'r', status: 'rejected' },
        ],
      });
      const result = await fetchWelfareRecords(TENANT);
      expect(result.map((r) => r.status)).toEqual(['open', 'in_progress', 'resolved', 'resolved']);
    });
  });

  describe('updateWelfareStatus', () => {
    // POST /boarding/returns: the observed return of the leave (leave_id)
    it('POSTs to /boarding/returns with the leave id for resolved', async () => {
      mockPost.mockResolvedValue({ data: { id: 'wr1' } });
      await updateWelfareStatus('wr1', 'resolved');
      expect(mockPost).toHaveBeenCalledWith('/boarding/returns', {
        leave_id: 'wr1',
        intent_id: expect.any(String),
        arrived_at: expect.any(String),
      });
      expect(mockPatch).not.toHaveBeenCalled();
    });

    it('does not PATCH the nonexistent exeats route', async () => {
      mockPost.mockResolvedValue({ data: { id: 'wr1' } });
      await updateWelfareStatus('wr1', 'in_progress');
      expect(mockPatch).not.toHaveBeenCalledWith('/boarding/leave-requests/wr1', expect.anything());
    });
  });

  describe('createWelfareRecord', () => {
    // R25-06/R25-09: takes (tenantId, input) and POSTs the exact
    // CreateExeatRequestDto fields — student_id, leave_start, leave_end, reason.
    it('calls POST /boarding/leave-requests with the required DTO fields', async () => {
      const input = {
        studentId: 's1',
        type: 'illness',
        description: 'Fever',
      };
      mockPost.mockResolvedValue({ data: { id: 'wr2' } });
      await createWelfareRecord(TENANT, input);
      const url = mockPost.mock.calls[0][0] as string;
      const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(url).toBe('/boarding/leave-requests');
      expect(body).toMatchObject({
        student_id: 's1',
        reason: 'Fever',
        destination: 'illness',
      });
      // Required DTO fields must be present (omitting them caused a 400).
      expect(typeof body.leave_start).toBe('string');
      expect(typeof body.leave_end).toBe('string');
      // requested_by is server-stamped from the JWT; sending it would be a
      // non-whitelisted prop the ValidationPipe 400s. It must NOT be in the body.
      expect(body).not.toHaveProperty('requested_by');
      // The non-whitelisted legacy keys must be gone.
      expect(body).not.toHaveProperty('departure_date');
      expect(body).not.toHaveProperty('expected_return_date');
      // priority has no exeat_requests column; it must not be sent (would be a
      // non-whitelisted prop the ValidationPipe rejects).
      expect(body).not.toHaveProperty('priority');
    });
  });

  describe('fetchBoardingStudents', () => {
    it('calls GET /boarding/allocations with default limit (tenant arg ignored)', async () => {
      await fetchBoardingStudents(TENANT);
      expect(mockGet).toHaveBeenCalledWith('/boarding/allocations', {
        params: { search: undefined, limit: 20 },
      });
    });

    it('passes the real search term — the tenant arg must not land in search', async () => {
      await fetchBoardingStudents(TENANT, 'Alice', 10);
      // R25-09: search must be the typed name, never the tenant UUID.
      expect(mockGet).toHaveBeenCalledWith('/boarding/allocations', {
        params: { search: 'Alice', limit: 10 },
      });
    });

    // Sibling field-name fix: GET /boarding/allocations returns raw
    // bed_allocations rows with the student nested under `students` and the
    // dormitory under `dormitory_rooms.dormitories`. The mapper must surface
    // those, not render blanks.
    it('flattens the nested student + dormitory from the raw allocation row', async () => {
      mockGet.mockResolvedValue({
        data: [
          {
            id: 'alloc-1',
            student_id: 'stu-7',
            students: {
              first_name: 'Bob',
              last_name: 'Osei',
              admission_number: 'ADM001',
            },
            dormitory_rooms: { dormitories: { name: 'Nyota House' } },
          },
        ],
      });
      const result = await fetchBoardingStudents(TENANT, 'Bob');
      expect(result[0].first_name).toBe('Bob');
      expect(result[0].last_name).toBe('Osei');
      expect(result[0].admission_number).toBe('ADM001');
      expect(result[0].boarding_allocations?.[0]?.boarding_houses?.name).toBe('Nyota House');
    });
  });
});
