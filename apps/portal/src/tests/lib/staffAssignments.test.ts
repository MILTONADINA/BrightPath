/**
 * Tests for lib/staffAssignments.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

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
  getUserStaffAssignments,
  getCurrentStaffAssignments,
  getClassStaffAssignments,
  isHomeroomTeacher,
  createStaffAssignment,
  updateStaffAssignment,
  endStaffAssignment,
  deleteStaffAssignment,
  listTenantStaffAssignments,
  type StaffAssignment,
} from '@/lib/staffAssignments';

const SAMPLE: StaffAssignment = {
  id: 'sa-1',
  user_id: 'user-1',
  tenant_id: 'tenant-1',
  class_id: 'class-1',
  is_class_teacher: true,
  effective_from: '2025-01-01',
  created_at: '2025-01-01',
  updated_at: '2025-01-01',
};

describe('getUserStaffAssignments', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns assignments from backend', async () => {
    mockGet.mockResolvedValue({ data: [SAMPLE] });
    const result = await getUserStaffAssignments('user-1');
    expect(result).toEqual([SAMPLE]);
    expect(mockGet).toHaveBeenCalledWith('/staff/user-1/assignments');
  });

  it('returns empty array when data is null', async () => {
    mockGet.mockResolvedValue({ data: null });
    expect(await getUserStaffAssignments('user-1')).toEqual([]);
  });
});

describe('getCurrentStaffAssignments', () => {
  beforeEach(() => vi.clearAllMocks());

  it('calls the /current endpoint', async () => {
    mockGet.mockResolvedValue({ data: [SAMPLE] });
    await getCurrentStaffAssignments('user-1');
    expect(mockGet).toHaveBeenCalledWith('/staff/user-1/assignments/current');
  });

  it('returns empty array on null data', async () => {
    mockGet.mockResolvedValue({ data: null });
    expect(await getCurrentStaffAssignments('user-1')).toEqual([]);
  });
});

describe('getClassStaffAssignments', () => {
  beforeEach(() => vi.clearAllMocks());

  it('calls the class staff-assignments endpoint', async () => {
    mockGet.mockResolvedValue({ data: [SAMPLE] });
    await getClassStaffAssignments('class-1');
    expect(mockGet).toHaveBeenCalledWith('/academic/classes/class-1/staff-assignments');
  });
});

describe('isHomeroomTeacher', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns true when backend says yes', async () => {
    mockGet.mockResolvedValue({ data: { isHomeroomTeacher: true } });
    const result = await isHomeroomTeacher('user-1', 'class-1');
    expect(result).toBe(true);
  });

  it('returns false when backend says no', async () => {
    mockGet.mockResolvedValue({ data: { isHomeroomTeacher: false } });
    expect(await isHomeroomTeacher('user-1', 'class-1')).toBe(false);
  });

  it('returns false when data is null', async () => {
    mockGet.mockResolvedValue({ data: null });
    expect(await isHomeroomTeacher('user-1', 'class-1')).toBe(false);
  });

  it('returns false on error (fail safe)', async () => {
    mockGet.mockRejectedValue(new Error('Network error'));
    expect(await isHomeroomTeacher('user-1', 'class-1')).toBe(false);
  });
});

describe('createStaffAssignment', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns success with assignment data', async () => {
    mockPost.mockResolvedValue({ data: SAMPLE });
    const result = await createStaffAssignment({ user_id: 'user-1', class_id: 'class-1' });
    expect(result.success).toBe(true);
    expect(result.assignment).toEqual(SAMPLE);
  });

  it('returns failure with error message on exception', async () => {
    mockPost.mockRejectedValue(new Error('Conflict'));
    const result = await createStaffAssignment({ user_id: 'user-1' });
    expect(result.success).toBe(false);
    expect(result.error).toContain('Conflict');
  });
});

describe('updateStaffAssignment', () => {
  beforeEach(() => vi.clearAllMocks());

  // The backend's /staff/assignments controller exposes only POST/GET/DELETE —
  // there is no PATCH /staff/assignments/:id route, and the table the legacy
  // effective_from/effective_to/is_class_teacher shape targeted was never built.
  // The implementation is a deliberate not-supported stub: it fires no request
  // and reports failure rather than sending a doomed PATCH.
  it('returns not-supported failure without calling the backend', async () => {
    const result = await updateStaffAssignment('sa-1', { is_class_teacher: false });
    expect(result.success).toBe(false);
    expect(result.error).toContain('not supported by the backend');
    expect(mockPatch).not.toHaveBeenCalled();
  });

  it('reports failure for any update payload', async () => {
    const result = await updateStaffAssignment('sa-1', {});
    expect(result.success).toBe(false);
    expect(result.error).toContain('not supported by the backend');
    expect(mockPatch).not.toHaveBeenCalled();
  });
});

describe('endStaffAssignment', () => {
  beforeEach(() => vi.clearAllMocks());

  // endStaffAssignment delegates to the not-supported updateStaffAssignment stub,
  // so it likewise fires no request and propagates the not-supported failure.
  it('delegates to updateStaffAssignment and reports not-supported', async () => {
    const result = await endStaffAssignment('sa-1', '2025-12-31');
    expect(result.success).toBe(false);
    expect(result.error).toContain('not supported by the backend');
    expect(mockPatch).not.toHaveBeenCalled();
  });

  it('reports not-supported when endDate is omitted', async () => {
    const result = await endStaffAssignment('sa-1');
    expect(result.success).toBe(false);
    expect(result.error).toContain('not supported by the backend');
    expect(mockPatch).not.toHaveBeenCalled();
  });
});

describe('deleteStaffAssignment', () => {
  beforeEach(() => vi.clearAllMocks());

  it('deletes from correct endpoint', async () => {
    mockDelete.mockResolvedValue({});
    const result = await deleteStaffAssignment('sa-1');
    expect(result.success).toBe(true);
    expect(mockDelete).toHaveBeenCalledWith('/staff/assignments/sa-1');
  });

  it('returns failure on error', async () => {
    mockDelete.mockRejectedValue(new Error('Forbidden'));
    const result = await deleteStaffAssignment('sa-1');
    expect(result.success).toBe(false);
    expect(result.error).toContain('Forbidden');
  });
});

describe('listTenantStaffAssignments', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetches all assignments', async () => {
    mockGet.mockResolvedValue({ data: [SAMPLE] });
    const result = await listTenantStaffAssignments();
    expect(result).toEqual([SAMPLE]);
    expect(mockGet).toHaveBeenCalledWith('/staff/assignments');
  });

  it('returns empty array when data is null', async () => {
    mockGet.mockResolvedValue({ data: null });
    expect(await listTenantStaffAssignments()).toEqual([]);
  });
});
