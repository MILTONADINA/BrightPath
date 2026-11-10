/**
 * Tests for lib/api/boarding.ts
 */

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
  fetchDormitories,
  fetchDormitoryById,
  createDormitory,
  updateDormitory,
  deleteDormitory,
  fetchRooms,
  createRoom,
  updateRoom,
  deleteRoom,
  fetchBedAllocations,
  allocateBed,
  endBedAllocation,
  fetchExeatRequests,
  createExeatRequest,
  approveExeat,
  rejectExeat,
  returnFromExeat,
  fetchMessBills,
  createMessBill,
  updateMessBill,
  getBoardingStats,
} from '@/lib/api/boarding';

describe('api/boarding', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({ data: {} });
    mockDelete.mockResolvedValue({});
  });

  // ---- Dormitories ----

  it('fetchDormitories calls GET /boarding/dormitories', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'd1', name: 'Block A', dormitory_type: 'male', capacity: 50 }],
    });
    const result = await fetchDormitories();
    expect(mockGet).toHaveBeenCalledWith('/boarding/dormitories', {
      params: { type: undefined, isActive: undefined },
    });
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Block A');
  });

  it('fetchDormitories passes type and isActive filters', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchDormitories('female', true);
    expect(mockGet).toHaveBeenCalledWith('/boarding/dormitories', {
      params: { type: 'female', isActive: true },
    });
  });

  it('fetchDormitoryById calls GET /boarding/dormitories/:id', async () => {
    mockGet.mockResolvedValue({ data: { id: 'd1', name: 'Block A' } });
    const result = await fetchDormitoryById('d1');
    expect(mockGet).toHaveBeenCalledWith('/boarding/dormitories/d1');
    expect(result.id).toBe('d1');
  });

  it('createDormitory calls POST /boarding/dormitories', async () => {
    mockPost.mockResolvedValue({ data: { id: 'd2', name: 'Block B', dormitory_type: 'female' } });
    const result = await createDormitory({
      name: 'Block B',
      dormitory_type: 'female',
      capacity: 30,
      is_active: true,
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/boarding/dormitories',
      expect.objectContaining({ name: 'Block B' })
    );
    expect(result.id).toBe('d2');
  });

  it('updateDormitory calls PATCH /boarding/dormitories/:id', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'd1', name: 'Block A Updated' } });
    const result = await updateDormitory('d1', { name: 'Block A Updated' });
    expect(mockPatch).toHaveBeenCalledWith('/boarding/dormitories/d1', {
      name: 'Block A Updated',
    });
    expect(result.name).toBe('Block A Updated');
  });

  it('deleteDormitory calls DELETE /boarding/dormitories/:id', async () => {
    await deleteDormitory('d1');
    expect(mockDelete).toHaveBeenCalledWith('/boarding/dormitories/d1');
  });

  // ---- Rooms ----

  it('fetchRooms calls GET /boarding/rooms', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'r1', room_number: '101' }] });
    const result = await fetchRooms();
    expect(mockGet).toHaveBeenCalledWith('/boarding/rooms', { params: undefined });
    expect(result).toHaveLength(1);
  });

  it('fetchRooms passes dormitoryId param', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchRooms('d1');
    expect(mockGet).toHaveBeenCalledWith('/boarding/rooms', {
      params: { dormitoryId: 'd1' },
    });
  });

  it('createRoom calls POST /boarding/rooms', async () => {
    mockPost.mockResolvedValue({ data: { id: 'r1', room_number: '101' } });
    const result = await createRoom({
      dormitory_id: 'd1',
      room_number: '101',
      capacity: 4,
      is_active: true,
    });
    expect(mockPost).toHaveBeenCalledWith('/boarding/rooms', expect.objectContaining({ room_number: '101' }));
    expect(result.id).toBe('r1');
  });

  it('updateRoom calls PATCH /boarding/rooms/:id', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'r1', capacity: 6 } });
    await updateRoom('r1', { capacity: 6 });
    expect(mockPatch).toHaveBeenCalledWith('/boarding/rooms/r1', { capacity: 6 });
  });

  it('deleteRoom calls DELETE /boarding/rooms/:id', async () => {
    await deleteRoom('r1');
    expect(mockDelete).toHaveBeenCalledWith('/boarding/rooms/r1');
  });

  // ---- Bed Allocations ----

  it('fetchBedAllocations calls GET /boarding/allocations', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'ba1', student_id: 's1' }] });
    const result = await fetchBedAllocations('r1', 's1', 'active');
    expect(mockGet).toHaveBeenCalledWith('/boarding/allocations', {
      params: { roomId: 'r1', studentId: 's1', status: 'active' },
    });
    expect(result).toHaveLength(1);
  });

  it('BP-BOARDING-PLACE-001: allocateBed posts the placement contract to /boarding/placements', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ba1', student_id: 's1', bed_number: 'A1' } });
    const result = await allocateBed({
      studentId: 's1',
      roomId: 'r1',
      bedNumber: 'A1',
      startDate: '2026-01-01',
      reason: 'Dormitory placement',
      intentId: 'intent-place-01',
    });
    expect(mockPost).toHaveBeenCalledWith('/boarding/placements', {
      learner_id: 's1',
      room_id: 'r1',
      bed_number: 'A1',
      start_date: '2026-01-01',
      reason: 'Dormitory placement',
      intent_id: 'intent-place-01',
    });
    expect(result.id).toBe('ba1');
  });

  it('endBedAllocation calls POST /boarding/allocations/:id/end', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ba1', is_active: false } });
    const result = await endBedAllocation('ba1');
    expect(mockPost).toHaveBeenCalledWith(
      '/boarding/allocations/ba1/end',
      expect.objectContaining({ endDate: expect.any(String) })
    );
    expect(result.id).toBe('ba1');
  });

  // ---- Exeat Requests ----

  it('fetchExeatRequests calls GET /boarding/leave-requests', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'ex1', status: 'pending' }] });
    const result = await fetchExeatRequests('pending', 's1');
    expect(mockGet).toHaveBeenCalledWith('/boarding/leave-requests', {
      params: { status: 'pending', studentId: 's1' },
    });
    expect(result).toHaveLength(1);
  });

  it('createExeatRequest calls POST /boarding/leave-requests', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ex1', reason: 'Medical' } });
    const result = await createExeatRequest({
      student_id: 's1',
      departure_date: '2026-01-15',
      expected_return_date: '2026-01-17',
      reason: 'Medical',
      destination: 'Nairobi',
      guardian_contact: '+254700000000',
      approved_by: undefined,
      notes: undefined,
      actual_return_date: undefined,
    });
    // Inverse-mapped to the backend CreateExeatRequestDto wire shape:
    // departure_date/expected_return_date → leave_start/leave_end, and the
    // non-DTO keys (approved_by/notes/actual_return_date) are dropped so the
    // global ValidationPipe (forbidNonWhitelisted) accepts the body.
    expect(mockPost).toHaveBeenCalledWith('/boarding/leave-requests', {
      student_id: 's1',
      leave_start: '2026-01-15',
      leave_end: '2026-01-17',
      reason: 'Medical',
      destination: 'Nairobi',
      guardian_contact: '+254700000000',
    });
    const sentBody = mockPost.mock.calls[mockPost.mock.calls.length - 1][1];
    expect(sentBody).not.toHaveProperty('departure_date');
    expect(sentBody).not.toHaveProperty('expected_return_date');
    expect(sentBody).not.toHaveProperty('approved_by');
    expect(sentBody).not.toHaveProperty('actual_return_date');
    expect(result.id).toBe('ex1');
  });

  it('approveExeat calls POST /boarding/leave-requests/:id/decision with APPROVE', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ex1', status: 'approved' } });
    const result = await approveExeat('ex1');
    expect(mockPost).toHaveBeenCalledWith('/boarding/leave-requests/ex1/decision', {
      decision: 'APPROVE',
    });
    expect(result.status).toBe('approved');
  });

  it('rejectExeat calls POST /boarding/leave-requests/:id/decision with REJECT and a reason', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ex1', status: 'rejected' } });
    await rejectExeat('ex1', 'Not approved by parent');
    expect(mockPost).toHaveBeenCalledWith('/boarding/leave-requests/ex1/decision', {
      decision: 'REJECT',
      reason: 'Not approved by parent',
    });
  });

  it('returnFromExeat calls POST /boarding/returns with leave_id, intent_id and arrived_at', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ex1', status: 'returned' } });
    const result = await returnFromExeat('ex1');
    expect(mockPost).toHaveBeenCalledWith('/boarding/returns', {
      leave_id: 'ex1',
      intent_id: expect.any(String),
      arrived_at: expect.any(String),
    });
    expect(result.id).toBe('ex1');
  });

  // ---- Mess Bills ----

  it('fetchMessBills calls GET /boarding/mess-bills', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'mb1', total_amount: '3000.00' }] });
    const result = await fetchMessBills(undefined, 'pending');
    expect(mockGet).toHaveBeenCalledWith('/boarding/mess-bills', {
      params: { hostelAllocationId: undefined, status: 'pending' },
    });
    expect(result).toHaveLength(1);
  });

  // The body must be CreateMessBillDto exactly: the column is `total_amount`
  // (there is no `amount`/`status` column on mess_bills), and INV-MONEY-002
  // makes it an @IsExactMoney STRING — a JSON number is a hard 400.
  it('createMessBill calls POST /boarding/mess-bills with the real DTO columns', async () => {
    mockPost.mockResolvedValue({ data: { id: 'mb1', total_amount: '3000.00' } });
    const result = await createMessBill({
      hostel_allocation_id: 'ba1',
      total_amount: '3000.00',
      billing_period_start: '2026-01-01',
      billing_period_end: '2026-01-31',
    });
    const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
    expect(mockPost).toHaveBeenCalledWith('/boarding/mess-bills', expect.any(Object));
    expect(typeof body.total_amount).toBe('string');
    expect(body.total_amount).toBe('3000.00');
    expect(body).not.toHaveProperty('amount');
    expect(body).not.toHaveProperty('status');
    expect(result.id).toBe('mb1');
  });

  it('createMessBill refuses a total_amount that cannot be sent exactly', async () => {
    await expect(
      createMessBill({
        hostel_allocation_id: 'ba1',
        total_amount: '3000.005',
        billing_period_start: '2026-01-01',
        billing_period_end: '2026-01-31',
      })
    ).rejects.toThrow(/total_amount/);
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('updateMessBill calls PATCH /boarding/mess-bills/:id', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'mb1', payment_status: 'paid' } });
    await updateMessBill('mb1', { amount_paid: '3000.00' });
    const body = mockPatch.mock.calls[0][1] as Record<string, unknown>;
    expect(mockPatch).toHaveBeenCalledWith('/boarding/mess-bills/mb1', expect.any(Object));
    expect(typeof body.amount_paid).toBe('string');
    expect(body.amount_paid).toBe('3000.00');
  });

  // ---- Stats ----

  it('getBoardingStats calls GET /boarding/stats', async () => {
    mockGet.mockResolvedValue({
      data: { totalDormitories: 3, totalAllocations: 45, pendingExeats: 2 },
    });
    const result = await getBoardingStats();
    expect(mockGet).toHaveBeenCalledWith('/boarding/stats');
    expect(result.totalDormitories).toBe(3);
    expect(result.pendingExeats).toBe(2);
  });
});
