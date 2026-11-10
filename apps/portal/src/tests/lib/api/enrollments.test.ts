/**
 * Tests for enrollments.ts API service layer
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
  fetchEnrollmentPage,
  fetchEnrollments,
  fetchEnrollmentsByStudent,
  fetchClassEnrollments,
  fetchStudentEnrollmentsWithDetails,
  fetchClassEnrollmentsWithDetails,
  fetchClassEnrollmentStats,
  createEnrollment,
  bulkEnroll,
  withdrawEnrollment,
  transferEnrollment,
  promoteEnrollments,
  getEnrollmentStats,
  bulkEnrollWithAuth,
  bulkPromoteWithAuth,
  checkExistingEnrollment,
  getClassCapacity,
  getActiveEnrollmentCount,
  createEnrollmentWithTenant,
  getEnrollmentById,
  updateEnrollmentById,
  completeEnrollment,
  createTransferEnrollment,
  deleteEnrollmentById,
  bulkEnrollStudents,
  batchPromoteStudents,
  batchWithdrawStudents,
  fetchSchoolIdByTenant,
  fetchBatchOperations,
  cancelBatchOperation,
} from '@/lib/api/enrollments';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);
const mockPatch = vi.mocked(backendApi.patch);
const mockDelete = vi.mocked(backendApi.delete);
const INTENT_ID = '00000000-0000-4000-8000-0000000000ab';

describe('enrollments API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ========== Fetch Functions ==========

  it('fetchEnrollments passes filters', async () => {
    mockGet.mockResolvedValueOnce({ data: [{ id: 'e1' }] } as any);
    const result = await fetchEnrollments({ status: 'active' });
    expect(mockGet).toHaveBeenCalledWith('/enrollments', { params: { status: 'active' } });
    expect(result).toEqual([{ id: 'e1' }]);
  });

  it('fetchEnrollments unwraps the paginated { data, meta } envelope', async () => {
    // GET /enrollments paginates: enrollments-lists.service returns { data, meta }.
    // The function must return the inner array, not the wrapper object.
    mockGet.mockResolvedValueOnce({
      data: {
        data: [{ id: 'e1' }, { id: 'e2' }],
        meta: { total: 2, page: 1, limit: 25, hasMore: false },
      },
    } as any);
    const result = await fetchEnrollments();
    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(2);
    expect(result[0].id).toBe('e1');
  });

  it('fetchEnrollmentPage preserves pagination metadata', async () => {
    const page = {
      data: [{ id: 'e26' }],
      meta: { total: 26, page: 2, limit: 25, hasMore: false },
    };
    mockGet.mockResolvedValueOnce({ data: page } as any);

    const result = await fetchEnrollmentPage({ classSectionId: 'cs1', page: 2, limit: 25 });

    expect(mockGet).toHaveBeenCalledWith('/enrollments', {
      params: { classSectionId: 'cs1', page: 2, limit: 25 },
    });
    expect(result).toEqual(page);
  });

  it('fetchEnrollmentsByStudent calls correct endpoint', async () => {
    mockGet.mockResolvedValueOnce({ data: [] } as any);
    await fetchEnrollmentsByStudent('s1');
    expect(mockGet).toHaveBeenCalledWith('/enrollments/student/s1', {
      params: { page: 1, limit: 100 },
    });
  });

  it('fetchClassEnrollments defaults status to active', async () => {
    mockGet.mockResolvedValueOnce({ data: [] } as any);
    await fetchClassEnrollments('cs1');
    expect(mockGet).toHaveBeenCalledWith('/enrollments/class/cs1', {
      params: { status: 'active', page: 1, limit: 100 },
    });
  });

  it('fetchStudentEnrollmentsWithDetails calls detailed endpoint', async () => {
    mockGet.mockResolvedValueOnce({ data: [{ id: 'e1' }] } as any);
    const result = await fetchStudentEnrollmentsWithDetails('s1');
    expect(mockGet).toHaveBeenCalledWith('/enrollments/student/s1/detailed', {
      params: { page: 1, limit: 100 },
    });
    expect(result).toEqual([{ id: 'e1' }]);
  });

  // The plain-array routes are page-windowed (max 100): a full page means
  // "request page + 1", so a 130-row result is never cut off at 100.
  it.each([
    ['fetchEnrollmentsByStudent', () => fetchEnrollmentsByStudent('s1'), '/enrollments/student/s1'],
    ['fetchClassEnrollments', () => fetchClassEnrollments('cs1'), '/enrollments/class/cs1'],
    ['fetchStudentEnrollmentsWithDetails', () => fetchStudentEnrollmentsWithDetails('s1'), '/enrollments/student/s1/detailed'],
  ])('%s reads every page, not just the first 100 rows', async (_name, call, url) => {
    const full = Array.from({ length: 100 }, (_, i) => ({ id: `e${i}` }));
    const tail = Array.from({ length: 30 }, (_, i) => ({ id: `t${i}` }));
    mockGet.mockResolvedValueOnce({ data: full } as never).mockResolvedValueOnce({ data: tail } as never);
    const result = await call();
    expect(result).toHaveLength(130);
    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(mockGet).toHaveBeenNthCalledWith(2, url, expect.objectContaining({
      params: expect.objectContaining({ page: 2, limit: 100 }),
    }));
  });

  // The roster now walks the PAGINATING /enrollments endpoint: the legacy
  // /enrollments/class/:id/detailed handler capped at 100 rows with no
  // completeness metadata and silently dropped the rest of the class.
  it('fetchClassEnrollmentsWithDetails defaults to enrolled', async () => {
    mockGet.mockResolvedValueOnce({
      data: { data: [], meta: { total: 0, page: 1, limit: 100, hasMore: false } },
    } as any);
    await fetchClassEnrollmentsWithDetails('cs1', 't1');
    expect(mockGet).toHaveBeenCalledWith('/enrollments', {
      params: { classSectionId: 'cs1', status: 'enrolled', page: 1, limit: 100 },
    });
  });

  it('fetchClassEnrollmentStats returns stats', async () => {
    const stats = { total: 30, active: 25, pending: 3, withdrawn: 2 };
    mockGet.mockResolvedValueOnce({ data: stats } as any);
    const result = await fetchClassEnrollmentStats('cs1');
    expect(result).toEqual(stats);
  });

  // ========== Mutation Functions ==========

  it('createEnrollment posts data', async () => {
    const input = { student_id: 's1', class_section_id: 'cs1', grade_level_id: 'g1', academic_year_id: 'ay1' };
    mockPost.mockResolvedValueOnce({ data: { id: 'e1', ...input } } as any);
    const result = await createEnrollment(input);
    expect(mockPost).toHaveBeenCalledWith('/enrollments', input);
    expect(result.id).toBe('e1');
  });

  it('bulkEnroll posts array of enrollments', async () => {
    const enrollments = [
      { student_id: 's1', class_section_id: 'cs1', grade_level_id: 'g1', academic_year_id: 'ay1' },
    ];
    mockPost.mockResolvedValueOnce({ data: [{ id: 'e1' }] } as any);
    const result = await bulkEnroll(enrollments);
    expect(mockPost).toHaveBeenCalledWith('/enrollments/bulk', { enrollments });
    expect(result).toHaveLength(1);
  });

  it('withdrawEnrollment posts the reason, the effective date and the intent id, bound to the Idempotency-Key header', async () => {
    mockPost.mockResolvedValueOnce({} as any);
    await withdrawEnrollment('e1', 'Moving away', '2026-11-09', INTENT_ID);
    expect(mockPost).toHaveBeenCalledWith(
      '/enrollments/e1/withdraw',
      { reason: 'Moving away', effective_date: '2026-11-09', intent_id: INTENT_ID },
      { headers: { 'idempotency-key': INTENT_ID } },
    );
  });

  it('transferEnrollment posts transfer data', async () => {
    mockPost.mockResolvedValueOnce({ data: { id: 'e2' } } as any);
    const result = await transferEnrollment('e1', 'cs2', 'g2');
    expect(mockPost).toHaveBeenCalledWith('/enrollments/e1/transfer', {
      newClassSectionId: 'cs2',
      newGradeLevelId: 'g2',
    });
    expect(result.id).toBe('e2');
  });

  it('promoteEnrollments returns promoted/failed counts', async () => {
    mockPost.mockResolvedValueOnce({ data: { promoted: 20, failed: 2 } } as any);
    const result = await promoteEnrollments('cs1', 'cs2', 'g2', 'ay2');
    expect(result).toEqual({ promoted: 20, failed: 2 });
  });

  it('getEnrollmentStats returns totals', async () => {
    mockGet.mockResolvedValueOnce({ data: { total: 100, active: 80, withdrawn: 20 } } as any);
    const result = await getEnrollmentStats('ay1');
    expect(result).toEqual({ total: 100, active: 80, withdrawn: 20 });
  });

  // ========== Bulk Operations with Auth ==========

  it('bulkEnrollWithAuth posts to /enrollments/bulk-students with gradeLevelId', async () => {
    mockPost.mockResolvedValueOnce({
      data: { enrolled: [{ id: 'e1' }, { id: 'e2' }], failed: [] },
    } as any);
    const result = await bulkEnrollWithAuth(['s1', 's2'], 'cs1', 'gl1', 'ay1');
    expect(mockPost).toHaveBeenCalledWith('/enrollments/bulk-students', {
      studentIds: ['s1', 's2'], classSectionId: 'cs1', gradeLevelId: 'gl1', academicYearId: 'ay1',
    });
    expect(result).toEqual({
      success: 2,
      failed: 0,
      outcomes: [
        { requestedId: 's1', status: 'succeeded' },
        { requestedId: 's2', status: 'succeeded' },
      ],
    });
  });

  it('bulkPromoteWithAuth posts to /enrollments/batch-promote with toGradeLevelId', async () => {
    mockPost.mockResolvedValueOnce({
      data: [
        { enrollmentId: 'e1', success: true },
        { enrollmentId: 'e2', success: false, error: 'Capacity reached' },
      ],
    } as any);
    const result = await bulkPromoteWithAuth(['e1', 'e2'], 'cs2', 'gl2', 'ay2');
    expect(mockPost).toHaveBeenCalledWith('/enrollments/batch-promote', {
      enrollmentIds: ['e1', 'e2'], toClassSectionId: 'cs2', toGradeLevelId: 'gl2', academicYearId: 'ay2',
    });
    expect(result).toEqual({
      success: 1,
      failed: 1,
      outcomes: [
        { requestedId: 'e1', status: 'succeeded' },
        { requestedId: 'e2', status: 'failed', reason: 'Capacity reached' },
      ],
    });
  });

  // ========== Detailed CRUD ==========

  it('checkExistingEnrollment queries with params', async () => {
    mockGet.mockResolvedValueOnce({ data: null } as any);
    const result = await checkExistingEnrollment('s1', 'cs1', 'ay1');
    expect(result).toBeNull();
  });

  it('getClassCapacity returns capacity number', async () => {
    mockGet.mockResolvedValueOnce({ data: { capacity: 40 } } as any);
    const result = await getClassCapacity('cs1');
    expect(result).toBe(40);
  });

  it('getActiveEnrollmentCount returns count', async () => {
    mockGet.mockResolvedValueOnce({ data: { count: 35 } } as any);
    const result = await getActiveEnrollmentCount('cs1');
    expect(result).toBe(35);
  });

  it('createEnrollmentWithTenant posts data', async () => {
    const input = { student_id: 's1', class_section_id: 'cs1', grade_level_id: 'g1', academic_year_id: 'ay1' };
    mockPost.mockResolvedValueOnce({ data: { id: 'e1' } } as any);
    await createEnrollmentWithTenant(input);
    expect(mockPost).toHaveBeenCalledWith('/enrollments', input);
  });

  it('getEnrollmentById returns enrollment', async () => {
    mockGet.mockResolvedValueOnce({ data: { id: 'e1' } } as any);
    const result = await getEnrollmentById('e1');
    expect(result).toEqual({ id: 'e1' });
  });

  it('updateEnrollmentById patches enrollment', async () => {
    mockPatch.mockResolvedValueOnce({ data: { id: 'e1', status: 'withdrawn' } } as any);
    const result = await updateEnrollmentById('e1', 't1', { status: 'withdrawn' });
    expect(mockPatch).toHaveBeenCalledWith('/enrollments/e1', { status: 'withdrawn' });
    expect(result.status).toBe('withdrawn');
  });

  it('completeEnrollment posts to complete endpoint', async () => {
    mockPost.mockResolvedValueOnce({} as any);
    await completeEnrollment('e1');
    expect(mockPost).toHaveBeenCalledWith('/enrollments/e1/complete');
  });

  it('createTransferEnrollment posts to the atomic /:id/transfer route', async () => {
    mockPost.mockResolvedValueOnce({ data: { id: 'e2' } } as any);
    // (enrollmentId, newClassSectionId, newGradeLevelId) → POST /enrollments/:id/transfer
    await createTransferEnrollment('enr1', 'cs2', 'g2');
    expect(mockPost).toHaveBeenCalledWith('/enrollments/enr1/transfer', expect.objectContaining({
      newClassSectionId: 'cs2',
      newGradeLevelId: 'g2',
    }));
  });

  it('deleteEnrollmentById calls delete', async () => {
    mockDelete.mockResolvedValueOnce({} as any);
    await deleteEnrollmentById('e1');
    expect(mockDelete).toHaveBeenCalledWith('/enrollments/e1');
  });

  it('bulkEnrollStudents posts bulk data', async () => {
    mockPost.mockResolvedValueOnce({ data: { enrolled: [{ id: 'e1' }], failed: [] } } as any);
    const result = await bulkEnrollStudents(['s1'], 'cs1', 'g1', 'ay1');
    expect(result.enrolled).toHaveLength(1);
    expect(result.failed).toHaveLength(0);
  });

  // ========== Batch Operations ==========

  it('batchPromoteStudents posts params', async () => {
    mockPost.mockResolvedValueOnce({ data: [{ enrollmentId: 'e1', success: true }] } as any);
    const result = await batchPromoteStudents({
      enrollmentIds: ['e1'],
      toClassSectionId: 'cs2',
      toGradeLevelId: 'g2',
      academicYearId: 'ay2',
    });
    expect(result).toHaveLength(1);
  });

  it('batchWithdrawStudents posts IDs, reason, effective date and intent id', async () => {
    mockPost.mockResolvedValueOnce({ data: [{ enrollmentId: 'e1', success: true }] } as any);
    const result = await batchWithdrawStudents(['e1'], 'Graduated', '2026-11-09', INTENT_ID);
    expect(result).toHaveLength(1);
    expect(mockPost).toHaveBeenCalledWith('/enrollments/batch-withdraw', {
      enrollmentIds: ['e1'],
      reason: 'Graduated',
      effective_date: '2026-11-09',
      intent_id: INTENT_ID,
    });
  });

  // ========== School/Tenant Lookup ==========

  it('fetchSchoolIdByTenant returns school ID', async () => {
    mockGet.mockResolvedValueOnce({ data: { school_id: 'sch1' } } as any);
    const result = await fetchSchoolIdByTenant();
    expect(result).toBe('sch1');
  });

  it('fetchSchoolIdByTenant returns null on error', async () => {
    mockGet.mockRejectedValueOnce(new Error('fail'));
    const result = await fetchSchoolIdByTenant();
    expect(result).toBeNull();
  });

  it('fetchSchoolIdByTenant returns null when no school_id', async () => {
    mockGet.mockResolvedValueOnce({ data: { school_id: null } } as any);
    const result = await fetchSchoolIdByTenant();
    expect(result).toBeNull();
  });

  // ========== Batch Operations API ==========

  it('fetchBatchOperations returns operations', async () => {
    mockGet.mockResolvedValueOnce({ data: [{ id: 'op1' }] } as any);
    const result = await fetchBatchOperations('enrollment', 'pending');
    expect(result).toHaveLength(1);
  });

  it('cancelBatchOperation posts cancel', async () => {
    mockPost.mockResolvedValueOnce({} as any);
    await cancelBatchOperation('op1');
    expect(mockPost).toHaveBeenCalledWith('/enrollments/batch-operations/op1/cancel');
  });
});
