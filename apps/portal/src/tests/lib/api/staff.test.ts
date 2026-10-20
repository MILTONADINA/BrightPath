/**
 * Tests for staff.ts API service layer
 *
 * Mocks backendApi and tests each exported function.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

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
  fetchStaff,
  fetchAllStaff,
  fetchStaffPage,
  fetchStaffById,
  createStaff,
  updateStaff,
  deleteStaff,
  assignSubjectToStaff,
  removeSubjectAssignment,
  fetchStaffAssignments,
  createLeaveRequest,
  approveLeaveRequest,
  rejectLeaveRequest,
  fetchLeaveRequests,
  getStaffLeaveBalance,
  fetchUserRoles,
  fetchDepartments,
  fetchDepartmentStats,
  getStaffStatistics,
  fetchUserHODDepartment,
  getSchoolInstitutionLevel,
  fetchDepartmentPresets,
  assignHOD,
  fetchHODAssignments,
  fetchDepartmentStatsBulk,
  fetchOrphanedHODsCount,
  deleteDepartment,
  fetchEligibleHODStaff,
  fetchPendingInvitations,
} from '@/lib/api/staff';

describe('Staff API Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============ Staff CRUD ============

  describe('fetchStaff', () => {
    it('calls GET /staff with params', async () => {
      mockGet.mockResolvedValueOnce({
        data: { data: [], meta: { total: 0, page: 1, limit: 10 } },
      });
      const result = await fetchStaff({ page: 1, limit: 10, search: 'John' });
      expect(mockGet).toHaveBeenCalledWith('/staff', {
        params: {
          page: 1,
          limit: 10,
          search: 'John',
          isTeachingStaff: undefined,
        },
      });
      expect(result).toEqual([]);
    });

    it('preserves page metadata and forwards only supported server filters', async () => {
      mockGet.mockResolvedValueOnce({
        data: {
          data: [{ id: 's26', staff_number: 'EMP026' }],
          meta: { total: 51, page: 2, limit: 25 },
        },
      });

      const result = await fetchStaffPage({
        page: 2,
        limit: 25,
        search: 'EMP026',
        isTeachingStaff: true,
      });

      expect(mockGet).toHaveBeenCalledWith('/staff', {
        params: {
          page: 2,
          limit: 25,
          search: 'EMP026',
          isTeachingStaff: true,
        },
      });
      expect(result).toEqual({
        data: [{ id: 's26', staff_number: 'EMP026' }],
        meta: { total: 51, page: 2, limit: 25 },
      });
    });

    it('exhausts every authoritative staff page for selectors and assignments', async () => {
      // Use a small reported page size to force the numbered pager through page 2.
      mockGet
        .mockReset()
        .mockResolvedValueOnce({
          data: { data: [{ id: 's1' }], meta: { total: 2, page: 1, limit: 1 } },
        })
        .mockResolvedValueOnce({
          data: { data: [{ id: 's2' }], meta: { total: 2, page: 2, limit: 1 } },
        });
      await expect(fetchAllStaff()).resolves.toEqual([{ id: 's1' }, { id: 's2' }]);
      expect(mockGet).toHaveBeenNthCalledWith(1, '/staff', {
        params: { page: 1, limit: 100, search: undefined, isTeachingStaff: undefined },
      });
      expect(mockGet).toHaveBeenNthCalledWith(2, '/staff', {
        params: { page: 2, limit: 100, search: undefined, isTeachingStaff: undefined },
      });
    });

    it('unwraps the paginated { data, meta } envelope to a populated array', async () => {
      // GET /staff paginates: staff-core-crud.service returns { data, meta }.
      // fetchStaff must unwrap the inner array so callers (.map/.filter) work.
      mockGet.mockResolvedValueOnce({
        data: {
          data: [
            { id: 's1', staff_number: 'EMP-1' },
            { id: 's2', staff_number: 'EMP-2' },
          ],
          meta: { total: 2, page: 1, limit: 25 },
        },
      });
      const result = await fetchStaff({ page: 1, limit: 25 });
      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('s1');
    });

    it('rejects a legacy raw array rather than inventing complete pagination metadata', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ id: 's9', staff_number: 'EMP-9' }] });
      await expect(fetchStaff({ page: 1, limit: 25 })).rejects.toThrow(
        'Staff directory response omitted authoritative pagination metadata',
      );
    });

    it('rejects a paginated envelope whose authoritative metadata is incomplete', async () => {
      mockGet.mockResolvedValueOnce({
        data: { data: [{ id: 's9', staff_number: 'EMP-9' }], meta: { total: 1 } },
      });
      await expect(fetchStaffPage({ page: 1, limit: 25 })).rejects.toThrow(
        'Staff directory response omitted authoritative pagination metadata',
      );
    });

    it('does not forward filters rejected by StaffQueryDto', async () => {
      mockGet.mockResolvedValueOnce({
        data: { data: [], meta: { total: 0, page: 1, limit: 25 } },
      });
      await fetchStaff({ status: 'active', department: 'math', employmentType: 'full_time' });
      expect(mockGet).toHaveBeenCalledWith('/staff', {
        params: {
          page: 1,
          limit: 25,
          search: undefined,
          isTeachingStaff: undefined,
        },
      });
    });
  });

  describe('fetchStaffById', () => {
    it('calls GET /staff/:id', async () => {
      const staff = { id: 's1', staff_number: 'S001' };
      mockGet.mockResolvedValueOnce({ data: staff });
      const result = await fetchStaffById('s1');
      expect(mockGet).toHaveBeenCalledWith('/staff/s1');
      expect(result).toEqual(staff);
    });
  });

  describe('createStaff', () => {
    it('calls POST /staff', async () => {
      const input = {
        fullName: 'Test',
        email: 'test@test.com',
        role: 'teacher',
        phone: '+254712345678',
        hireDate: '2025-01-15',
        designation: 'teacher',
      };
      mockPost.mockResolvedValueOnce({ data: { id: 's1' } });
      const result = await createStaff(input);
      expect(mockPost).toHaveBeenCalledWith('/staff', input);
      expect(result).toEqual({ id: 's1' });
    });
  });

  describe('updateStaff', () => {
    it('calls PATCH /staff/:id', async () => {
      mockPatch.mockResolvedValueOnce({ data: { id: 's1', phone: '123' } });
      const result = await updateStaff('s1', { phone: '123' });
      expect(mockPatch).toHaveBeenCalledWith('/staff/s1', { phone: '123' });
      expect(result).toEqual({ id: 's1', phone: '123' });
    });
  });

  describe('deleteStaff', () => {
    it('uses the identity-offboarding DELETE endpoint', async () => {
      mockDelete.mockResolvedValueOnce({ data: { id: 's1', deleted_at: '2026-08-17' } });
      const result = await deleteStaff('s1');
      expect(mockDelete).toHaveBeenCalledWith('/staff/s1');
      expect(mockPatch).not.toHaveBeenCalled();
      expect(result).toEqual(expect.objectContaining({ deleted_at: '2026-08-17' }));
    });
  });

  // ============ Assignments ============

  describe('assignSubjectToStaff', () => {
    it('calls POST /staff/assignments', async () => {
      const input = {
        staffId: 's1',
        subjectId: 'sub1',
        classId: 'c1',
        academicYearId: 'ay1',
        isClassTeacher: true,
      };
      mockPost.mockResolvedValueOnce({ data: { id: 'a1' } });
      const result = await assignSubjectToStaff(input);
      expect(mockPost).toHaveBeenCalledWith('/staff/assignments', input);
      expect(result).toEqual({ id: 'a1' });
    });
  });

  describe('removeSubjectAssignment', () => {
    it('calls DELETE /staff/assignments/:id', async () => {
      mockDelete.mockResolvedValueOnce({ data: { success: true } });
      const result = await removeSubjectAssignment('a1');
      expect(mockDelete).toHaveBeenCalledWith('/staff/assignments/a1');
      expect(result).toEqual({ success: true });
    });
  });

  describe('fetchStaffAssignments', () => {
    it('calls GET /staff/:id/assignments with optional academicYearId', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ id: 'a1' }] });
      const result = await fetchStaffAssignments('s1', 'ay1');
      expect(mockGet).toHaveBeenCalledWith('/staff/s1/assignments', {
        params: { academicYearId: 'ay1' },
      });
      expect(result).toEqual([{ id: 'a1' }]);
    });

    it('works without academicYearId', async () => {
      mockGet.mockResolvedValueOnce({ data: [] });
      await fetchStaffAssignments('s1');
      expect(mockGet).toHaveBeenCalledWith('/staff/s1/assignments', {
        params: { academicYearId: undefined },
      });
    });
  });

  // ============ Leave Management ============

  describe('createLeaveRequest', () => {
    // R49-02: the backend CreateLeaveRequestDto whitelists snake_case fields +
    // a required total_days; the previous camelCase body 400'd. The body must
    // be snake_case with an inclusive total_days derived from the date range.
    // staff_id is resolved server-side (self-service create) — the client never
    // sends it (the Supabase User has no staff PK; an empty string 400'd).
    it('calls POST /staff/leave/requests with the snake_case DTO + total_days and NO staff_id', async () => {
      mockPost.mockResolvedValueOnce({ data: { id: 'lr1', status: 'pending' } });
      const result = await createLeaveRequest({
        leave_type: 'annual',
        start_date: '2025-01-01',
        end_date: '2025-01-05',
        reason: 'Vacation',
      });
      expect(mockPost).toHaveBeenCalledWith('/staff/leave/requests', {
        leave_type: 'annual',
        start_date: '2025-01-01',
        end_date: '2025-01-05',
        total_days: 5,
        reason: 'Vacation',
      });
      expect(result.status).toBe('pending');
    });
  });

  describe('approveLeaveRequest', () => {
    it('posts an APPROVED decision with the reviewed version', async () => {
      mockPost.mockResolvedValueOnce({ data: { id: 'lr1', status: 'approved' } });
      const result = await approveLeaveRequest('lr1', 'admin1', undefined, 4);
      expect(mockPost).toHaveBeenCalledWith('/staff/leave/requests/lr1/decisions', {
        decision: 'APPROVED',
        expected_version: 4,
      });
      expect(result.status).toBe('approved');
    });
  });

  describe('rejectLeaveRequest', () => {
    it('posts a REJECTED decision with reason and reviewed version', async () => {
      mockPost.mockResolvedValueOnce({ data: { id: 'lr1', status: 'rejected' } });
      const result = await rejectLeaveRequest('lr1', 'admin1', 'Not enough coverage', undefined, 4);
      expect(mockPost).toHaveBeenCalledWith('/staff/leave/requests/lr1/decisions', {
        decision: 'REJECTED',
        expected_version: 4,
        reason: 'Not enough coverage',
      });
      expect(result.status).toBe('rejected');
    });
  });

  describe('fetchLeaveRequests', () => {
    it('fetches by staffId and filters by status', async () => {
      mockGet.mockResolvedValueOnce({
        data: [
          { id: 'lr1', status: 'pending' },
          { id: 'lr2', status: 'approved' },
        ],
      });
      const result = await fetchLeaveRequests({ staffId: 's1', status: 'pending' });
      expect(mockGet).toHaveBeenCalledWith('/staff/leave/requests/staff/s1', {
        params: { after: undefined, limit: 100 },
      });
      expect(result).toEqual([{ id: 'lr1', status: 'pending', days_count: null }]);
    });

    it('fetches all leave requests without staffId', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ id: 'lr1' }] });
      const result = await fetchLeaveRequests({ status: 'approved' });
      expect(mockGet).toHaveBeenCalledWith('/staff/leave/requests', {
        params: { after: undefined, limit: 100, status: 'approved' },
      });
      expect(result).toEqual([{ id: 'lr1', days_count: null }]);
    });

    it('returns all when staffId provided but no status filter', async () => {
      const items = [
        { id: 'lr1', status: 'pending' },
        { id: 'lr2', status: 'approved' },
      ];
      mockGet.mockResolvedValueOnce({ data: items });
      const result = await fetchLeaveRequests({ staffId: 's1' });
      expect(result).toEqual([
        { id: 'lr1', status: 'pending', days_count: null },
        { id: 'lr2', status: 'approved', days_count: null },
      ]);
    });

    it('maps the backend requested_days decimal string onto the rendered days_count field', async () => {
      mockGet.mockResolvedValueOnce({
        data: [{ id: 'lr1', status: 'pending', requested_days: '5.00' }],
      });
      const result = await fetchLeaveRequests({ status: 'approved' });
      expect(result).toEqual([
        { id: 'lr1', status: 'pending', requested_days: '5.00', days_count: 5 },
      ]);
    });

    it('never reads the retired total_days column as the day count', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ id: 'lr1', status: 'pending', total_days: 5 }] });
      const result = await fetchLeaveRequests({ status: 'approved' });
      expect(result).toEqual([{ id: 'lr1', status: 'pending', total_days: 5, days_count: null }]);
    });
  });

  describe('getStaffLeaveBalance', () => {
    it('calls GET /staff/leave/balance/:staffId', async () => {
      mockGet.mockResolvedValueOnce({ data: { annual: 20, sick: 10 } });
      const result = await getStaffLeaveBalance('s1', 2025);
      expect(mockGet).toHaveBeenCalledWith('/staff/leave/balance/s1');
      expect(result).toEqual({ annual: 20, sick: 10 });
    });
  });

  // ============ User Roles ============

  describe('fetchUserRoles', () => {
    it('calls GET /users/:id/roles', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ role: 'teacher' }] });
      const result = await fetchUserRoles('u1');
      expect(mockGet).toHaveBeenCalledWith('/users/u1/roles');
      expect(result).toEqual([{ role: 'teacher' }]);
    });
  });

  // ============ Departments ============

  describe('fetchDepartments', () => {
    it('calls GET /departments with optional schoolId', async () => {
      mockGet.mockResolvedValueOnce({
        data: { data: [], meta: { total: 0, page: 1, limit: 100, hasMore: false } },
      });
      await fetchDepartments('t1', 'school1');
      expect(mockGet).toHaveBeenCalledWith('/departments', {
        params: { schoolId: 'school1', page: 1, limit: 100 },
      });
    });

    it('normalizes the raw Prisma HOD column head_of_department_id → head_id', async () => {
      // Backend returns unaliased Prisma rows. The Assigned/Vacant indicator reads
      // `head_id`, so fetchDepartments must map `head_of_department_id` onto it.
      mockGet.mockResolvedValueOnce({
        data: {
          data: [{
            id: 'd1',
            name: 'Math',
            code: 'MATH',
            description: 'Mathematics',
            school_id: 'school1',
            head_of_department_id: 'staff-9',
            created_at: '2025-01-01T00:00:00Z',
            updated_at: '2025-01-02T00:00:00Z',
          }],
          meta: { total: 1, page: 1, limit: 100, hasMore: false },
        },
      });
      const result = await fetchDepartments('t1', 'school1');
      expect(result).toEqual([
        {
          id: 'd1',
          name: 'Math',
          code: 'MATH',
          description: 'Mathematics',
          school_id: 'school1',
          head_id: 'staff-9',
          created_at: '2025-01-01T00:00:00Z',
          updated_at: '2025-01-02T00:00:00Z',
        },
      ]);
    });

    it('falls back to organization_id for school_id and defaults nullable fields', async () => {
      // A department with no HOD (Vacant) and only organization_id set: head_id must be
      // null, school_id must fall back to organization_id, and absent scalars default.
      mockGet.mockResolvedValueOnce({
        data: {
          data: [{
            id: 'd2',
            name: 'Science',
            code: null,
            description: null,
            school_id: null,
            organization_id: 'org-7',
            head_of_department_id: null,
            created_at: null,
            updated_at: null,
          }],
          meta: { total: 1, page: 1, limit: 100, hasMore: false },
        },
      });
      const result = await fetchDepartments('t1');
      expect(result).toEqual([
        {
          id: 'd2',
          name: 'Science',
          code: '',
          description: null,
          school_id: 'org-7',
          head_id: null,
          created_at: '',
          updated_at: '',
        },
      ]);
    });

    it('fails closed when the backend omits the page contract', async () => {
      mockGet.mockResolvedValueOnce({ data: undefined });
      await expect(fetchDepartments('t1', 'school1')).rejects.toThrow();
    });

    it('loads department 101 for complete selectors', async () => {
      const first = Array.from({ length: 100 }, (_, index) => ({
        id: `d${index + 1}`,
        name: `Department ${index + 1}`,
      }));
      mockGet
        .mockResolvedValueOnce({
          data: { data: first, meta: { total: 101, page: 1, limit: 100, hasMore: true } },
        })
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'd101', name: 'Zoology' }],
            meta: { total: 101, page: 2, limit: 100, hasMore: false },
          },
        });

      const result = await fetchDepartments('t1', 'school1');

      expect(result).toHaveLength(101);
      expect(result[100]).toEqual(expect.objectContaining({ id: 'd101', name: 'Zoology' }));
      expect(mockGet).toHaveBeenLastCalledWith('/departments', {
        params: { schoolId: 'school1', page: 2, limit: 100 },
      });
    });
  });

  describe('fetchDepartmentStats', () => {
    it('calls GET /departments/:id/stats', async () => {
      const stats = {
        staffCount: 5,
        coursesCount: 10,
        activeAssessments: 3,
        pendingGrades: 2,
        passRate: 85,
      };
      mockGet.mockResolvedValueOnce({ data: stats });
      const result = await fetchDepartmentStats('d1');
      expect(mockGet).toHaveBeenCalledWith('/departments/d1/stats');
      expect(result).toEqual(stats);
    });
  });

  describe('getStaffStatistics', () => {
    it('calls GET /staff/stats', async () => {
      const stats = {
        total: 50,
        active: 45,
        onLeave: 5,
        teaching: 30,
        nonTeaching: 20,
        fullTime: 40,
        partTime: 8,
        contract: 2,
      };
      mockGet.mockResolvedValueOnce({ data: stats });
      const result = await getStaffStatistics('org1');
      expect(mockGet).toHaveBeenCalledWith('/staff/stats', {
        params: { organizationId: 'org1' },
      });
      expect(result).toEqual(stats);
    });
  });

  // ============ HOD ============

  describe('fetchUserHODDepartment', () => {
    it('returns HOD department data', async () => {
      const dept = {
        id: 'h1',
        department_id: 'd1',
        department_name: 'Science',
        staff_count: 10,
        course_count: 5,
      };
      mockGet.mockResolvedValueOnce({ data: dept });
      const result = await fetchUserHODDepartment('u1');
      // Backend resolves the current HOD's department from the JWT.
      expect(mockGet).toHaveBeenCalledWith('/hod/department');
      expect(result).toEqual(dept);
    });

    it('returns null when the backend reports the HOD genuinely has no department', async () => {
      // Honest-empty: backend answers 200 with a null body.
      mockGet.mockResolvedValueOnce({ data: null });
      const result = await fetchUserHODDepartment('u1');
      expect(result).toBeNull();
    });

    it('PROPAGATES a request failure instead of masking it as "no department"', async () => {
      // Regression: the old `catch { return null }` made an outage indistinguishable
      // from the honest-empty case above, so the HOD dashboard rendered
      // "You have not been assigned to a department yet" during a 5xx/403.
      mockGet.mockRejectedValueOnce(new Error('Request failed with status code 503'));
      await expect(fetchUserHODDepartment('u1')).rejects.toThrow('503');
    });
  });

  describe('getSchoolInstitutionLevel', () => {
    it('returns institution level from the school basic `type` field', async () => {
      mockGet.mockResolvedValueOnce({ data: { type: 'secondary' } });
      const result = await getSchoolInstitutionLevel('school1');
      expect(mockGet).toHaveBeenCalledWith('/organization/schools/school1/basic');
      expect(result).toBe('secondary');
    });

    it('returns null without a schoolId (no request made)', async () => {
      const result = await getSchoolInstitutionLevel();
      expect(result).toBeNull();
      expect(mockGet).not.toHaveBeenCalled();
    });

    it('INV-TRUTH-001: propagates an error instead of reporting no institution level', async () => {
      mockGet.mockRejectedValueOnce(new Error('fail'));
      await expect(getSchoolInstitutionLevel('school1')).rejects.toThrow('fail');
    });
  });

  describe('fetchDepartmentPresets', () => {
    it('calls GET /staff/department-presets with optional level', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ id: 'p1', name: 'Science' }] });
      const result = await fetchDepartmentPresets('secondary');
      expect(mockGet).toHaveBeenCalledWith('/staff/department-presets', {
        params: { level: 'secondary' },
      });
      expect(result).toEqual([{ id: 'p1', name: 'Science' }]);
    });

    it('passes undefined params when no level', async () => {
      mockGet.mockResolvedValueOnce({ data: [] });
      await fetchDepartmentPresets();
      expect(mockGet).toHaveBeenCalledWith('/staff/department-presets', { params: undefined });
    });
  });

  describe('assignHOD', () => {
    it('calls POST /principal/assign-hod with snake_case AssignHodDto body', async () => {
      mockPost.mockResolvedValueOnce({ data: { id: 'hod1' } });
      const result = await assignHOD('d1', 's1', 'role change');
      expect(mockPost).toHaveBeenCalledWith('/principal/assign-hod', {
        department_id: 'd1',
        hod_id: 's1',
        reason: 'role change',
      });
      expect(result).toEqual({ id: 'hod1' });
    });

    it('omits reason when not supplied', async () => {
      mockPost.mockResolvedValueOnce({ data: { id: 'hod2' } });
      await assignHOD('d1', 's1');
      expect(mockPost).toHaveBeenCalledWith('/principal/assign-hod', {
        department_id: 'd1',
        hod_id: 's1',
      });
    });
  });

  describe('fetchHODAssignments', () => {
    it('calls GET /staff/hod-assignments with optional departmentId', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ id: 'hod1' }] });
      const result = await fetchHODAssignments('d1');
      expect(mockGet).toHaveBeenCalledWith('/staff/hod-assignments', {
        params: { after: undefined, departmentId: 'd1', limit: 100 },
      });
      expect(result).toEqual([{ id: 'hod1' }]);
    });

    it('passes undefined params when no departmentId', async () => {
      mockGet.mockResolvedValueOnce({ data: [] });
      await fetchHODAssignments();
      expect(mockGet).toHaveBeenCalledWith('/staff/hod-assignments', {
        params: { after: undefined, departmentId: undefined, limit: 100 },
      });
    });
  });

  // ============ Department Stats & Management ============

  describe('fetchDepartmentStatsBulk', () => {
    it('returns empty object for empty array', async () => {
      const result = await fetchDepartmentStatsBulk([]);
      expect(result).toEqual({});
      expect(mockPost).not.toHaveBeenCalled();
    });

    it('aggregates per-id GET /departments/:id/stats', async () => {
      mockGet
        .mockResolvedValueOnce({ data: { staffCount: 5, coursesCount: 3 } })
        .mockResolvedValueOnce({ data: { staffCount: 2, coursesCount: 0 } });
      const result = await fetchDepartmentStatsBulk(['d1', 'd2']);
      expect(mockGet).toHaveBeenCalledWith('/departments/d1/stats');
      expect(mockGet).toHaveBeenCalledWith('/departments/d2/stats');
      expect(mockPost).not.toHaveBeenCalled();
      expect(result).toEqual({
        d1: { staffCount: 5, coursesCount: 3 },
        d2: { staffCount: 2, coursesCount: 0 },
      });
    });

    it('INV-TRUTH-001: rejects the bulk read when any department stats read fails', async () => {
      mockGet
        .mockResolvedValueOnce({ data: { staffCount: 5, coursesCount: 3 } })
        .mockRejectedValueOnce(new Error('404'));
      await expect(fetchDepartmentStatsBulk(['d1', 'bad'])).rejects.toThrow('404');
    });
  });

  describe('fetchOrphanedHODsCount', () => {
    it('returns count', async () => {
      mockGet.mockResolvedValueOnce({ data: { count: 3 } });
      const result = await fetchOrphanedHODsCount();
      expect(result).toBe(3);
    });

    it('INV-TRUTH-001: propagates an error instead of reporting zero orphaned HODs', async () => {
      mockGet.mockRejectedValueOnce(new Error('fail'));
      await expect(fetchOrphanedHODsCount()).rejects.toThrow('fail');
    });
  });

  describe('deleteDepartment', () => {
    it('calls DELETE /departments/:id', async () => {
      mockDelete.mockResolvedValueOnce({});
      await deleteDepartment('d1');
      expect(mockDelete).toHaveBeenCalledWith('/departments/d1');
    });
  });

  describe('fetchEligibleHODStaff', () => {
    it('calls GET /staff/eligible-hod with schoolId param', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ id: 's1' }] });
      const result = await fetchEligibleHODStaff('school1');
      expect(mockGet).toHaveBeenCalledWith('/staff/eligible-hod', {
        params: { schoolId: 'school1' },
      });
      expect(result).toEqual([{ id: 's1' }]);
    });
  });

  describe('fetchPendingInvitations', () => {
    it('calls GET /invitations with status=pending', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ id: 'inv1', status: 'pending' }] });
      const result = await fetchPendingInvitations();
      expect(mockGet).toHaveBeenCalledWith('/invitations', { params: { status: 'pending' } });
      expect(result).toEqual([{ id: 'inv1', status: 'pending' }]);
    });
  });
});
