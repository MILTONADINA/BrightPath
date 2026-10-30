/**
 * Tests for lib/api/students.ts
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

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import {
  fetchStudents,
  fetchStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
  getStudentStats,
  bulkImportStudents,
  fetchStudentsForExport,
  fetchStudentsBasicList,
  fetchStudentProfile,
  fetchStudentFees,
  fetchStudentPayments,
  fetchStudentAttendance,
  fetchStudentInvoices,
  fetchStudentMessages,
  fetchChildrenForParent,
  fetchStudentActivities,
} from '@/lib/api/students';
import {
  summaryPayment,
  summaryStudentId,
  validStudentFinancialSummary,
} from '@/tests/fixtures/student-financial-summary';

describe('api/students', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'new' } });
    mockPatch.mockResolvedValue({ data: { id: 'updated' } });
    mockDelete.mockResolvedValue({});
  });

  // ---- Core CRUD ----

  it('fetchStudents calls GET /students and returns {students, total}', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 's1', first_name: 'Alice' }],
      meta: { total: 42, page: 1, limit: 10, hasMore: true },
    });
    const result = await fetchStudents({ limit: 10, status: 'active' });
    expect(mockGet).toHaveBeenCalledWith('/students', expect.objectContaining({
      params: expect.objectContaining({ limit: 10, status: 'active' }),
    }));
    expect(result.students).toHaveLength(1);
    expect(result.total).toBe(42);
  });

  it('fetchStudents walks every backend page when callers need the full list', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      id: `s${index + 1}`,
    }));
    mockGet
      .mockResolvedValueOnce({
        data: firstPage,
        meta: { total: 101, page: 1, limit: 100, hasMore: true },
      })
      .mockResolvedValueOnce({
        data: [{ id: 's101' }],
        meta: { total: 101, page: 2, limit: 100, hasMore: false },
      });

    const result = await fetchStudents();

    expect(mockGet).toHaveBeenNthCalledWith(1, '/students', {
      params: {
        page: 1,
        limit: 100,
        search: undefined,
        status: undefined,
        class_id: undefined,
      },
    });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/students', {
      params: {
        page: 2,
        limit: 100,
        search: undefined,
        status: undefined,
        class_id: undefined,
      },
    });
    expect(result.students).toHaveLength(101);
    expect(result.students.slice(-1)[0]?.id).toBe('s101');
    expect(result.total).toBe(101);
  });

  it('fetchStudents calculates page from offset and limit', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchStudents({ offset: 20, limit: 10 });
    expect(mockGet).toHaveBeenCalledWith('/students', expect.objectContaining({
      params: expect.objectContaining({ page: 3 }),
    }));
  });

  it('fetchStudentById calls GET /students/:id', async () => {
    mockGet.mockResolvedValue({ data: { id: 's1', first_name: 'Bob', admission_number: 'A001' } });
    const result = await fetchStudentById('s1');
    expect(mockGet).toHaveBeenCalledWith('/students/s1');
    expect(result.first_name).toBe('Bob');
  });

  it('createStudent calls POST /students', async () => {
    mockPost.mockResolvedValue({ data: { id: 's1', first_name: 'Carol' } });
    const result = await createStudent({
      first_name: 'Carol',
      last_name: 'Smith',
      date_of_birth: '2010-01-01',
      gender: 'female',
      enrollment_date: '2026-01-15',
    });
    expect(mockPost).toHaveBeenCalledWith('/students', expect.objectContaining({ first_name: 'Carol' }));
    expect(result.id).toBe('s1');
  });

  it('updateStudent calls PATCH /students/:id', async () => {
    mockPatch.mockResolvedValue({ data: { id: 's1', first_name: 'Updated' } });
    const result = await updateStudent('s1', { first_name: 'Updated' });
    expect(mockPatch).toHaveBeenCalledWith('/students/s1', { first_name: 'Updated' });
    expect(result.first_name).toBe('Updated');
  });

  it('deleteStudent calls DELETE /students/:id', async () => {
    await deleteStudent('s1');
    expect(mockDelete).toHaveBeenCalledWith('/students/s1');
  });

  it('getStudentStats calls GET /students/stats', async () => {
    mockGet.mockResolvedValue({ data: { total: 850 } });
    const result = await getStudentStats();
    expect(mockGet).toHaveBeenCalledWith('/students/stats');
    expect(result.total).toBe(850);
  });

  it('bulkImportStudents calls POST /students/bulk-import', async () => {
    mockPost.mockResolvedValue({ data: { successful: 2, failed: 0 } });
    const result = await bulkImportStudents([
      { first_name: 'Alice', last_name: 'A', date_of_birth: '2010-01-01', gender: 'female', enrollment_date: '2026-01-01' },
    ]);
    expect(mockPost).toHaveBeenCalledWith('/students/bulk-import', { students: expect.any(Array) });
    expect(result).toEqual({ success: 2, failed: 0, errors: undefined });
  });

  // ---- Export / Lists ----

  // INV-TENANCY-003: the old assertion pinned a SCHOOL uuid being transmitted
  // under the name `tenantId` to an endpoint that binds no query parameter,
  // i.e. a tenant-wide dump behind a school label. The export is now honestly
  // unscoped, and a school-scoped request is refused rather than answered with
  // the other school's rows.
  it('fetchStudentsForExport calls GET /export/students/json unscoped', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 's1', full_name: 'Alice' }] });
    const result = await fetchStudentsForExport();
    expect(mockGet).toHaveBeenCalledWith('/export/students/json');
    expect(result[0].full_name).toBe('Alice');
  });

  it('fetchStudentsForExport refuses a school-scoped export', async () => {
    mockGet.mockClear();
    await expect(fetchStudentsForExport('sc1')).rejects.toThrow(
      /cannot be scoped to a single school/,
    );
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('fetchStudentsBasicList derives the list from GET /students', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 's1', admission_number: 'A001', first_name: 'Alice', last_name: 'Doe' }],
      meta: { total: 1, page: 1, limit: 100, hasMore: false },
    });
    const result = await fetchStudentsBasicList();
    expect(mockGet).toHaveBeenCalledWith('/students', {
      params: {
        page: 1,
        limit: 100,
        search: undefined,
        status: undefined,
        class_id: undefined,
      },
    });
    expect(result[0].full_name).toBe('Alice Doe');
  });

  // ---- Dashboard ----

  it('fetchStudentProfile calls GET /students/by-profile/:id', async () => {
    mockGet.mockResolvedValue({ data: { id: 's1', admission_number: 'A001' } });
    const result = await fetchStudentProfile('p1');
    expect(mockGet).toHaveBeenCalledWith('/students/by-profile/p1');
    expect(result?.id).toBe('s1');
  });

  it('fetchStudentFees calls GET /finance/students/:id/fees', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'f1', amount: 5000 }] });
    const result = await fetchStudentFees('s1');
    expect(mockGet).toHaveBeenCalledWith('/finance/students/s1/fees', {
      params: { limit: 100 },
    });
    expect(result[0].amount).toBe(5000);
  });

  it('fetchStudentPayments derives from GET /finance/students/:id/summary (no dead /payments route)', async () => {
    // R63: GET /finance/students/:id/payments does not exist; the list is read
    // from the student/parent-accessible summary route which returns { payments }.
    mockGet.mockResolvedValue({
      data: validStudentFinancialSummary(summaryStudentId, {
        payments: [summaryPayment(summaryStudentId, { payment_reference: 'R1' })],
      }),
    });
    const result = await fetchStudentPayments(summaryStudentId);
    expect(mockGet).toHaveBeenCalledWith(
      `/finance/students/${summaryStudentId}/summary`,
    );
    expect(result[0].amount).toBe('50.00');
    // payment_reference is coalesced into reference_number at the boundary
    expect(result[0].reference_number).toBe('R1');
  });

  it('fetchStudentPayments rejects numeric money in a successful summary', async () => {
    mockGet.mockResolvedValue({
      data: validStudentFinancialSummary(summaryStudentId, {
        payments: [summaryPayment(summaryStudentId, { amount: 50 })],
      }),
    });
    await expect(fetchStudentPayments(summaryStudentId)).rejects.toThrow(
      'Student financial summary is incomplete or inconsistent',
    );
  });

  it('fetchStudentAttendance calls GET /attendance/student/:id/records with date params', async () => {
    mockGet.mockResolvedValue({ data: { data: [{ id: 'att1', date: '2026-01-10', status: 'present' }], meta: { total: 1, page: 1, limit: 100, hasMore: false } } });
    const result = await fetchStudentAttendance('s1', '2026-01-01', '2026-01-31');
    expect(mockGet).toHaveBeenCalledWith('/attendance/student/s1/records', {
      params: { fromDate: '2026-01-01', toDate: '2026-01-31', page: 1, limit: 100 },
    });
    expect(result[0].status).toBe('present');
  });

  it('fetchStudentInvoices calls GET /finance/students/:id/invoices', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'inv1', invoice_number: 'INV-001', total_amount: 10000, paid_amount: 0, status: 'unpaid', due_date: '2026-02-01', created_at: '2026-01-01' }] });
    const result = await fetchStudentInvoices('s1');
    expect(mockGet).toHaveBeenCalledWith('/finance/students/s1/invoices', {
      params: { limit: 100 },
    });
    expect(result[0].invoice_number).toBe('INV-001');
  });

  it('fetchStudentMessages requests the authoritative inbox page', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'msg1', subject: 'Hello', body: 'Test', created_at: '2026-01-01', sender: { id: 'other' } }] });
    const result = await fetchStudentMessages('p1');
    expect(mockGet).toHaveBeenCalledWith('/communication/messages', {
      params: { folder: 'inbox', page: 1, limit: 50 },
    });
    expect(result[0].subject).toBe('Hello');
  });

  // ---- Parent ----

  it('fetchChildrenForParent remaps the flat backend row into the nested selector shape', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'link1', student_id: 'stu1', full_name: 'Jane', admission_number: 'A001', class_name: 'Grade 1' }] });
    const result = await fetchChildrenForParent('parent1');
    expect(mockGet).toHaveBeenCalledWith('/parents/parent1/children');
    // id must be the real student id (not the student_guardians link id) so
    // downstream child-scoped queries hit the right student.
    expect(result[0].id).toBe('stu1');
    expect(result[0].profiles.full_name).toBe('Jane');
    expect(result[0].admission_number).toBe('A001');
    expect(result[0].enrollments[0].classes.name).toBe('Grade 1');
  });

  // ---- Activity Log ----

  it('fetchStudentActivities calls GET /students/:id/activities', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'act1', type: 'grade', description: 'Scored 90%', timestamp: '2026-01-10T09:00:00Z' }] });
    const result = await fetchStudentActivities('s1');
    expect(mockGet).toHaveBeenCalledWith('/students/s1/activities');
    expect(result[0].type).toBe('grade');
  });

  it('fetchStudentActivities returns empty array on error', async () => {
    mockGet.mockRejectedValue(new Error('Server error'));
    const result = await fetchStudentActivities('s1');
    expect(result).toEqual([]);
  });
});
