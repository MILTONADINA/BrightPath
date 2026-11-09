import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import { backendApi } from '@/lib/api/backendApi';
import {
  summaryPayment,
  summaryStudentId,
  validStudentFinancialSummary,
} from '@/tests/fixtures/student-financial-summary';
import {
  fetchStudents,
  fetchStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
  getStudentStats,
  bulkImportStudents,
  fetchStudentsForExport,
  fetchStaffForExport,
  fetchStudentsBasicList,
  fetchStudentCertificates,
  fetchStudentAchievements,
  fetchCounselingSessions,
  createCounselingSession,
  getCurrentUserContext,
  importStudentsViaEdgeFunction,
  fetchStudentProfile,
  fetchStudentCoursesCount,
  fetchStudentRecentGrades,
  fetchStudentAllGrades,
  fetchStudentGradeSubjects,
  fetchStudentFees,
  fetchStudentPayments,
  fetchStudentFeeSummary,
  fetchStudentAttendance,
  fetchStudentAttendanceSummary,
  fetchStudentMaterials,
  fetchLibraryBooks,
  fetchStudentBookLoans,
  fetchStudentAnnouncements,
  fetchStudentTimetableSlots,
  fetchChildrenForParent,
  fetchStudentProfileWithEnrollments,
  fetchStudentCoursesCountByClass,
  fetchRecentGradesWithAssessments,
  fetchStudentIdByProfile,
  fetchTermsForStudent,
  fetchStudentGradesWithDetails,
  fetchStudentInvoices,
  fetchPaymentsForInvoices,
  fetchStudentAttendanceRecords,
  fetchStudentTimetableByClass,
  fetchStudentAnnouncementsWithFilters,
  fetchStudentAssignmentsWithStatus,
  fetchAssignmentDetail,
  fetchLibraryBooksForStudent,
  fetchStudentBookLoansDetailed,
  fetchStudentLearningMaterials,
  fetchStudentSchoolAnnouncements,
  fetchStudentMessages,
  fetchStudentIdByUserIdForLibrary,
  fetchBorrowedBooksWithDetails,
  fetchStudentWithEnrollmentsForMaterials,
  fetchEnrolledSubjectsFromTimetable,
  fetchCourseMaterialsForStudent,
  fetchStudentActivities,
  fetchClassParents,
  fetchAllParents,
  fetchStudentTranscriptInfo,
  fetchStudentTranscriptHistory,
} from '@/lib/api/students';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);
const mockPatch = vi.mocked(backendApi.patch);
const mockDelete = vi.mocked(backendApi.delete);

describe('Students API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // =========================================================================
  // CORE STUDENT OPERATIONS
  // =========================================================================

  describe('fetchStudents', () => {
    // F-043: the backendApi interceptor unwraps the single envelope to the bare
    // `data` array, so the mocked get() now resolves to { data: Student[] }.
    it('should fetch students with default params', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 's1' }] } as never);
      const result = await fetchStudents();
      expect(mockGet).toHaveBeenCalledWith('/students', {
        params: { page: 1, limit: 100, search: undefined, status: undefined, class_id: undefined },
      });
      expect(result).toEqual({ students: [{ id: 's1' }], total: 1 });
    });

    it('should compute page from offset and limit', async () => {
      mockGet.mockResolvedValue({ data: [] } as never);
      await fetchStudents({ offset: 20, limit: 10 });
      expect(mockGet).toHaveBeenCalledWith('/students', expect.objectContaining({
        params: expect.objectContaining({ page: 3 }),
      }));
    });

    it('should pass search and status params', async () => {
      mockGet.mockResolvedValue({ data: [] } as never);
      await fetchStudents({ search: 'John', status: 'active', classId: 'c1' });
      expect(mockGet).toHaveBeenCalledWith('/students', {
        params: expect.objectContaining({ search: 'John', status: 'active', class_id: 'c1' }),
      });
    });
  });

  describe('fetchStudentById', () => {
    it('should fetch a student by ID', async () => {
      const student = { id: 's1', first_name: 'John' };
      mockGet.mockResolvedValue({ data: student } as never);
      const result = await fetchStudentById('s1');
      expect(mockGet).toHaveBeenCalledWith('/students/s1');
      expect(result).toEqual(student);
    });
  });

  describe('createStudent', () => {
    it('should create a student', async () => {
      // organization_id/tenant_id are derived server-side and intentionally
      // not part of the payload.
      const input = { first_name: 'Jane', last_name: 'Doe', date_of_birth: '2010-01-01', gender: 'female' as const, enrollment_date: '2024-01-01' };
      const created = { id: 's2', ...input };
      mockPost.mockResolvedValue({ data: created } as never);
      const result = await createStudent(input);
      expect(mockPost).toHaveBeenCalledWith('/students', input);
      expect(result).toEqual(created);
    });
  });

  describe('updateStudent', () => {
    it('should update a student', async () => {
      const updates = { first_name: 'Janet' };
      mockPatch.mockResolvedValue({ data: { id: 's1', ...updates } } as never);
      const result = await updateStudent('s1', updates);
      expect(mockPatch).toHaveBeenCalledWith('/students/s1', updates);
      expect(result.first_name).toBe('Janet');
    });
  });

  describe('deleteStudent', () => {
    it('should soft delete a student', async () => {
      mockDelete.mockResolvedValue({} as never);
      await deleteStudent('s1');
      expect(mockDelete).toHaveBeenCalledWith('/students/s1');
    });
  });

  describe('getStudentStats', () => {
    it('should return student stats', async () => {
      mockGet.mockResolvedValue({ data: { total: 42 } } as never);
      const result = await getStudentStats();
      expect(mockGet).toHaveBeenCalledWith('/students/stats');
      expect(result).toEqual({ total: 42 });
    });

    // INV-TENANCY-003: this case used to assert the DEFECT — an organization id
    // accepted, never transmitted, and the tenant-wide total returned under a
    // school label. The scope is now sent and must be confirmed by the server.
    it('sends the organization scope and refuses an unconfirmed answer', async () => {
      mockGet.mockResolvedValue({ data: { total: 42 } } as never);
      await expect(getStudentStats('org1')).rejects.toThrow(/cannot be scoped to a single school/);
      expect(mockGet).toHaveBeenCalledWith('/students/stats', {
        params: { organization_id: 'org1' },
      });
    });
  });

  describe('bulkImportStudents', () => {
    it('should POST the array to /students/bulk-import and map the summary', async () => {
      const students = [{ first_name: 'A', last_name: 'B', date_of_birth: '2010-01-01', gender: 'male' as const, enrollment_date: '2024-01-01' }];
      mockPost.mockResolvedValue({ data: { successful: 1, failed: 1, errors: [{ row: 1, message: 'bad email' }] } } as never);
      const result = await bulkImportStudents(students);
      expect(mockPost).toHaveBeenCalledWith('/students/bulk-import', { students });
      expect(result).toEqual({ success: 1, failed: 1, errors: ['Row 2: bad email'] });
    });
  });

  // =========================================================================
  // EXPORT FUNCTIONS
  // =========================================================================

  describe('fetchStudentsForExport', () => {
    // INV-TENANCY-003: these two used to assert that a SCHOOL uuid was sent as
    // `tenantId` to an endpoint that binds no query parameter at all, so the
    // "school export" was a tenant-wide dump. The lie is gone; the unscoped
    // call is the honest tenant-wide export.
    it('should fetch students for export', async () => {
      mockGet.mockResolvedValue({ data: [{ id: '1' }] } as never);
      const result = await fetchStudentsForExport();
      expect(mockGet).toHaveBeenCalledWith('/export/students/json');
      expect(result).toEqual([{ id: '1' }]);
    });

    it('should return empty array when data is null', async () => {
      mockGet.mockResolvedValue({ data: null } as never);
      const result = await fetchStudentsForExport();
      expect(result).toEqual([]);
    });
  });

  describe('fetchStaffForExport', () => {
    it('should fetch staff for export', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'st1' }] } as never);
      const result = await fetchStaffForExport();
      expect(mockGet).toHaveBeenCalledWith('/export/staff/json');
      expect(result).toEqual([{ id: 'st1' }]);
    });

    it('should return empty array when data is null', async () => {
      mockGet.mockResolvedValue({ data: null } as never);
      const result = await fetchStaffForExport();
      expect(result).toEqual([]);
    });
  });

  describe('fetchStudentsBasicList', () => {
    it('derives the basic list from the paginated /students endpoint', async () => {
      mockGet.mockResolvedValue({
        data: [{ id: '1', admission_number: 'A1', first_name: 'Test', last_name: 'User' }],
        meta: { total: 1, page: 1, limit: 100, hasMore: false },
      } as never);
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
      expect(result).toEqual([{ id: '1', admission_number: 'A1', full_name: 'Test User' }]);
    });

    it('should return empty array when data is null', async () => {
      mockGet.mockResolvedValue({ data: null } as never);
      const result = await fetchStudentsBasicList();
      expect(result).toEqual([]);
    });
  });

  // =========================================================================
  // CERTIFICATES, ACHIEVEMENTS, COUNSELING
  // =========================================================================

  describe('fetchStudentCertificates', () => {
    const page = { data: [{ id: 'c1' }], meta: { total: 1, limit: 100, hasMore: false, nextCursor: null } };

    it('should fetch one page of certificates for a student', async () => {
      mockGet.mockResolvedValue({ data: page } as never);
      const result = await fetchStudentCertificates('s1');
      expect(mockGet).toHaveBeenCalledWith('/students/s1/certificates');
      expect(result).toEqual(page);
    });

    it('should request the next page with its cursor', async () => {
      mockGet.mockResolvedValue({ data: { ...page, meta: { ...page.meta, hasMore: false } } } as never);
      await fetchStudentCertificates('s1', 'cur-1');
      expect(mockGet).toHaveBeenCalledWith('/students/s1/certificates', { params: { cursor: 'cur-1' } });
    });

    it('should return an empty page when studentId is undefined', async () => {
      const result = await fetchStudentCertificates(undefined);
      expect(mockGet).not.toHaveBeenCalled();
      expect(result.data).toEqual([]);
      expect(result.meta.hasMore).toBe(false);
    });
  });

  describe('fetchStudentAchievements', () => {
    const page = { data: [{ id: 'a1' }], meta: { total: 1, limit: 100, hasMore: false, nextCursor: null } };

    it('should fetch one page of achievements for a student', async () => {
      mockGet.mockResolvedValue({ data: page } as never);
      const result = await fetchStudentAchievements('s1');
      expect(mockGet).toHaveBeenCalledWith('/students/s1/achievements');
      expect(result).toEqual(page);
    });

    it('should return an empty page when studentId is undefined', async () => {
      const result = await fetchStudentAchievements(undefined);
      expect(mockGet).not.toHaveBeenCalled();
      expect(result.data).toEqual([]);
      expect(result.meta.hasMore).toBe(false);
    });
  });

  describe('fetchCounselingSessions', () => {
    it('should fetch counseling sessions with studentId', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'cs1' }] } as never);
      const result = await fetchCounselingSessions('s1', 'c1');
      expect(mockGet).toHaveBeenCalledWith('/students/counseling/sessions', {
        params: { studentId: 's1', counselorId: 'c1', page: 1, limit: 100 },
      });
      expect(result).toEqual([{ id: 'cs1' }]);
    });

    it('reads every page, not just the first 100 sessions', async () => {
      const full = Array.from({ length: 100 }, (_, i) => ({ id: `a${i}` }));
      mockGet
        .mockResolvedValueOnce({ data: full } as never)
        .mockResolvedValueOnce({ data: [{ id: 'last' }] } as never);
      const result = await fetchCounselingSessions('s1', 'c1');
      expect(result).toHaveLength(101);
      expect(mockGet).toHaveBeenNthCalledWith(2, '/students/counseling/sessions', {
        params: { studentId: 's1', counselorId: 'c1', page: 2, limit: 100 },
      });
    });
  });

  describe('createCounselingSession', () => {
    it('should create a counseling session', async () => {
      const input = {
        student_id: 's1',
        counselor_id: 'c1',
        session_date: '2024-01-01',
        reason: 'Academic support follow-up',
      };
      mockPost.mockResolvedValue({ data: { id: 'cs1', ...input } } as never);
      const result = await createCounselingSession(input);
      expect(mockPost).toHaveBeenCalledWith('/students/counseling/sessions', input);
      expect(result).toEqual({ id: 'cs1', ...input });
    });
  });

  // =========================================================================
  // IMPORT
  // =========================================================================

  describe('getCurrentUserContext', () => {
    it('should get current user context', async () => {
      const ctx = { userId: 'u1', tenant_id: 't1', school_id: 's1' };
      mockGet.mockResolvedValue({ data: ctx } as never);
      const result = await getCurrentUserContext();
      expect(mockGet).toHaveBeenCalledWith('/auth/context');
      expect(result).toEqual(ctx);
    });
  });

  describe('importStudentsViaEdgeFunction', () => {
    it('should import students', async () => {
      const students = [{ admission_number: 'A1', full_name: 'Test' }];
      const response = { successful: 1, failed: 0, context: {} };
      mockPost.mockResolvedValue({ data: response } as never);
      const result = await importStudentsViaEdgeFunction(students);
      expect(mockPost).toHaveBeenCalledWith('/students/bulk-import', { students });
      expect(result).toEqual(response);
    });
  });

  // =========================================================================
  // STUDENT DASHBOARD
  // =========================================================================

  describe('fetchStudentProfile', () => {
    it('should fetch student profile by profileId', async () => {
      const profile = { id: 's1', admission_number: 'A1' };
      mockGet.mockResolvedValue({ data: profile } as never);
      const result = await fetchStudentProfile('p1');
      expect(mockGet).toHaveBeenCalledWith('/students/by-profile/p1');
      expect(result).toEqual(profile);
    });
  });

  describe('fetchStudentCoursesCount', () => {
    it('should return courses count', async () => {
      mockGet.mockResolvedValue({ data: { count: 5 } } as never);
      const result = await fetchStudentCoursesCount('s1');
      expect(mockGet).toHaveBeenCalledWith('/students/s1/courses-count');
      expect(result).toBe(5);
    });
  });

  describe('fetchStudentRecentGrades', () => {
    it('should fetch recent grades with default limit', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'g1' }] } as never);
      const result = await fetchStudentRecentGrades('s1');
      expect(mockGet).toHaveBeenCalledWith('/grades/student/s1', { params: { limit: 5 } });
      expect(result).toEqual([{ id: 'g1' }]);
    });

    it('should pass custom limit', async () => {
      mockGet.mockResolvedValue({ data: [] } as never);
      await fetchStudentRecentGrades('s1', 10);
      expect(mockGet).toHaveBeenCalledWith('/grades/student/s1', { params: { limit: 10 } });
    });
  });

  describe('fetchStudentAllGrades', () => {
    it('should fetch all grades', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'g1' }] } as never);
      const result = await fetchStudentAllGrades('s1');
      expect(mockGet).toHaveBeenCalledWith('/grades/student/s1', { params: { limit: 100 } });
      expect(result).toEqual([{ id: 'g1' }]);
    });
  });

  describe('fetchStudentGradeSubjects', () => {
    it('should fetch subjects for a class', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'sub1' }] } as never);
      const result = await fetchStudentGradeSubjects('c1');
      expect(mockGet).toHaveBeenCalledWith('/classes/c1/subjects');
      expect(result).toEqual([{ id: 'sub1' }]);
    });
  });

  describe('fetchStudentFees', () => {
    it('should fetch fees for a student', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'f1', amount: '100.00', currency: 'KES' }] } as never);
      const result = await fetchStudentFees('s1');
      expect(mockGet).toHaveBeenCalledWith('/finance/students/s1/fees', {
        params: { limit: 100 },
      });
      expect(result).toEqual([{ id: 'f1', amount: '100.00', currency: 'KES' }]);
    });

    it('walks the server cursor until the fee history is complete', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'new', amount: '2.00', currency: 'KES' }],
            meta: { hasMore: true, nextCursor: 'fee-cursor', total: 2 },
          },
        } as never)
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'old', amount: '1.00', currency: 'KES' }],
            meta: { hasMore: false, nextCursor: null, total: 2 },
          },
        } as never);
      await expect(fetchStudentFees('s1')).resolves.toHaveLength(2);
      expect(mockGet).toHaveBeenNthCalledWith(2, '/finance/students/s1/fees', {
        params: { limit: 100, after: 'fee-cursor' },
      });
    });
  });

  describe('fetchStudentPayments', () => {
    it('derives payments from the student/parent-accessible summary route', async () => {
      // R63: no GET /finance/students/:id/payments route exists; read { payments }
      // off GET /finance/students/:id/summary instead.
      mockGet.mockResolvedValue({
        data: validStudentFinancialSummary(summaryStudentId, {
          payments: [summaryPayment(summaryStudentId)],
        }),
      } as never);
      const result = await fetchStudentPayments(summaryStudentId);
      expect(mockGet).toHaveBeenCalledWith(
        `/finance/students/${summaryStudentId}/summary`,
      );
      expect(result[0]).toMatchObject({
        id: '80000000-0000-4000-8000-000000000001',
        amount: '50.00',
        reference_number: 'PAY-1',
      });
    });

    it('rejects a missing payment array instead of manufacturing an empty list', async () => {
      const malformed = validStudentFinancialSummary(summaryStudentId);
      delete (malformed as { payments?: unknown[] }).payments;
      mockGet.mockResolvedValue({ data: malformed } as never);
      await expect(fetchStudentPayments(summaryStudentId)).rejects.toThrow(
        'Student financial summary is incomplete or inconsistent',
      );
    });
  });

  describe('fetchStudentFeeSummary', () => {
    it('should fetch fee summary', async () => {
      const response = validStudentFinancialSummary(summaryStudentId);
      mockGet.mockResolvedValue({ data: response } as never);
      const result = await fetchStudentFeeSummary(summaryStudentId);
      expect(mockGet).toHaveBeenCalledWith(
        `/finance/students/${summaryStudentId}/summary`,
      );
      expect(result).toEqual(response);
    });
  });

  describe('fetchStudentAttendance', () => {
    it('should fetch attendance without date params', async () => {
      mockGet.mockResolvedValue({ data: { data: [{ id: 'a1', date: '2024-01-01', status: 'present' }], meta: { total: 1, page: 1, limit: 100, hasMore: false } } } as never);
      const result = await fetchStudentAttendance('s1');
      expect(mockGet).toHaveBeenCalledWith('/attendance/student/s1/records', { params: { fromDate: undefined, toDate: undefined, page: 1, limit: 100 } });
      expect(result).toEqual([{ id: 'a1', date: '2024-01-01', status: 'present' }]);
    });

    it('should pass date range params', async () => {
      mockGet.mockResolvedValue({ data: { data: [], meta: { total: 1, page: 1, limit: 100, hasMore: false } } } as never);
      await fetchStudentAttendance('s1', '2024-01-01', '2024-01-31');
      expect(mockGet).toHaveBeenCalledWith('/attendance/student/s1/records', {
        params: { fromDate: '2024-01-01', toDate: '2024-01-31', page: 1, limit: 100 },
      });
    });
  });

  describe('fetchStudentAttendanceSummary', () => {
    it('should fetch attendance summary', async () => {
      mockGet.mockResolvedValue({ data: { present: 20, absent: 5 } } as never);
      const result = await fetchStudentAttendanceSummary('s1');
      expect(mockGet).toHaveBeenCalledWith('/attendance/stats/student/s1');
      expect(result).toEqual({ present: 20, absent: 5 });
    });
  });

  describe('fetchStudentMaterials', () => {
    it('should fetch learning materials by classId', async () => {
      mockGet.mockResolvedValue({
        data: { data: [{ id: 'm1', title: 'Math' }], meta: { total: 1, limit: 100, hasMore: false, nextCursor: null } },
      } as never);
      const result = await fetchStudentMaterials('c1');
      expect(mockGet).toHaveBeenCalledWith('/academic/materials', { params: { classId: 'c1', limit: 100 } });
      expect(result).toEqual([{ id: 'm1', title: 'Math' }]);
    });
  });

  describe('fetchLibraryBooks', () => {
    it('should fetch library books with search', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'b1', title: 'Physics' }] } as never);
      const result = await fetchLibraryBooks('t1', 'Physics');
      expect(mockGet).toHaveBeenCalledWith('/library/books', { params: { search: 'Physics' } });
      expect(result).toEqual([{ id: 'b1', title: 'Physics' }]);
    });
  });

  describe('fetchStudentBookLoans', () => {
    it('should fetch student book loans', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'l1', book_id: 'b1' }] } as never);
      const result = await fetchStudentBookLoans('s1');
      expect(mockGet).toHaveBeenCalledWith('/library/borrowings', { params: { borrowerId: 's1' } });
      expect(result).toEqual([{ id: 'l1', book_id: 'b1' }]);
    });
  });

  describe('fetchStudentAnnouncements', () => {
    it('fetches every announcement cursor page with classId', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: { data: [{ id: 'an1' }], meta: { hasMore: true, nextCursor: 'announcement-1' } },
        } as never)
        .mockResolvedValueOnce({
          data: { data: [{ id: 'an2' }], meta: { hasMore: false, nextCursor: null } },
        } as never);
      const result = await fetchStudentAnnouncements('t1', 'c1');
      expect(mockGet).toHaveBeenNthCalledWith(1, '/communication/announcements', {
        params: { target_audience: 'students', classId: 'c1', limit: 100 },
      });
      expect(mockGet).toHaveBeenNthCalledWith(2, '/communication/announcements', {
        params: {
          target_audience: 'students',
          classId: 'c1',
          limit: 100,
          after: 'announcement-1',
        },
      });
      expect(result).toEqual([{ id: 'an1' }, { id: 'an2' }]);
    });
  });

  describe('fetchStudentTimetableSlots', () => {
    it('should fetch timetable slots', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'ts1' }] } as never);
      const result = await fetchStudentTimetableSlots('c1');
      expect(mockGet).toHaveBeenCalledWith('/classes/c1/timetable');
      expect(result).toEqual([{ id: 'ts1' }]);
    });
  });

  // =========================================================================
  // PARENT DASHBOARD
  // =========================================================================

  describe('fetchChildrenForParent', () => {
    it('should fetch children for parent and remap the flat row to the nested shape', async () => {
      mockGet.mockResolvedValue({
        data: [{ id: 'link1', student_id: 's1', full_name: 'Ada', admission_number: 'A1', class_name: 'P1' }],
      } as never);
      const result = await fetchChildrenForParent('p1');
      expect(mockGet).toHaveBeenCalledWith('/parents/p1/children');
      expect(result).toEqual([
        {
          id: 's1',
          admission_number: 'A1',
          profiles: { id: 's1', full_name: 'Ada' },
          enrollments: [{ classes: { name: 'P1' } }],
        },
      ]);
    });

    it('emits empty enrollments when the child has no class assigned', async () => {
      mockGet.mockResolvedValue({
        data: [{ id: 'link2', student_id: 's2', full_name: 'Ben', admission_number: 'A2' }],
      } as never);
      const result = await fetchChildrenForParent('p1');
      expect(result[0].enrollments).toEqual([]);
      expect(result[0].id).toBe('s2');
    });
  });

  // =========================================================================
  // EXTENDED - STUDENT HOME PAGE
  // =========================================================================

  describe('fetchStudentProfileWithEnrollments', () => {
    it('should fetch profile with enrollments', async () => {
      mockGet.mockResolvedValue({ data: { id: 's1', student_enrollments: [] } } as never);
      const result = await fetchStudentProfileWithEnrollments('p1');
      expect(mockGet).toHaveBeenCalledWith('/students/by-profile/p1/with-enrollments');
      expect(result).toEqual({ id: 's1', student_enrollments: [] });
    });
  });

  describe('fetchStudentCoursesCountByClass', () => {
    it('should fetch courses count by class', async () => {
      mockGet.mockResolvedValue({ data: Array.from({ length: 8 }, (_, i) => ({ id: `s${i}` })) } as never);
      const result = await fetchStudentCoursesCountByClass('c1');
      expect(mockGet).toHaveBeenCalledWith('/classes/c1/subjects');
      expect(result).toBe(8);
    });
  });

  describe('fetchRecentGradesWithAssessments', () => {
    it('should fetch recent grades with assessments', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'g1', score: 90 }] } as never);
      const result = await fetchRecentGradesWithAssessments('s1', 3);
      expect(mockGet).toHaveBeenCalledWith('/grades/student/s1/with-assessments', { params: { limit: 3 } });
      expect(result).toEqual([{ id: 'g1', score: 90 }]);
    });

    it('should use default limit of 5', async () => {
      mockGet.mockResolvedValue({ data: [] } as never);
      await fetchRecentGradesWithAssessments('s1');
      expect(mockGet).toHaveBeenCalledWith('/grades/student/s1/with-assessments', { params: { limit: 5 } });
    });
  });

  // =========================================================================
  // GRADES PAGE
  // =========================================================================

  describe('fetchStudentIdByProfile', () => {
    it('should fetch student ID by profile', async () => {
      mockGet.mockResolvedValue({ data: { id: 's1' } } as never);
      const result = await fetchStudentIdByProfile('p1');
      expect(mockGet).toHaveBeenCalledWith('/students/by-profile/p1/id');
      expect(result).toEqual({ id: 's1' });
    });
  });

  describe('fetchTermsForStudent', () => {
    it('should fetch academic terms', async () => {
      mockGet.mockResolvedValue({ data: { data: [{ id: 't1', name: 'Term 1' }] } } as never);
      const result = await fetchTermsForStudent('t1');
      expect(mockGet).toHaveBeenCalledWith('/academic/terms');
      expect(result).toEqual([{ id: 't1', name: 'Term 1' }]);
    });
  });

  describe('fetchStudentGradesWithDetails', () => {
    // F-009: must hit the real canonical route /grades/student/:id (the
    // backend has no /detailed alias). The route now includes the enriched
    // assessments{terms} shape the Academics tab renders.
    it('should fetch grades from the canonical route with termId', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'g1', marks_obtained: 85 }] } as never);
      const result = await fetchStudentGradesWithDetails('s1', 'term1');
      expect(mockGet).toHaveBeenCalledWith('/grades/student/s1', { params: { termId: 'term1', limit: 100 } });
      expect(result).toEqual([{ id: 'g1', marks_obtained: 85 }]);
    });

    it('should fetch without termId', async () => {
      mockGet.mockResolvedValue({ data: [] } as never);
      await fetchStudentGradesWithDetails('s1');
      expect(mockGet).toHaveBeenCalledWith('/grades/student/s1', { params: { termId: undefined, limit: 100 } });
    });

    it('never calls the non-existent /detailed alias (F-009 regression)', async () => {
      mockGet.mockResolvedValue({ data: [] } as never);
      await fetchStudentGradesWithDetails('s1', 'term1');
      const url = mockGet.mock.calls[0][0] as string;
      expect(url).not.toContain('/detailed');
    });
  });

  // =========================================================================
  // FEES PAGE
  // =========================================================================

  describe('fetchStudentInvoices', () => {
    it('should fetch invoices for a student', async () => {
      mockGet.mockResolvedValue({
        data: [{ id: 'inv1', total_amount: 500, amount_paid: 200 }],
      } as never);
      const result = await fetchStudentInvoices('s1');
      expect(mockGet).toHaveBeenCalledWith('/finance/students/s1/invoices', {
        params: { limit: 100 },
      });
      // amount_paid → paid_amount, with exact Decimal strings preserved.
      expect(result).toEqual([
        { id: 'inv1', total_amount: '500.00', paid_amount: '200.00' },
      ]);
    });
  });

  describe('fetchPaymentsForInvoices', () => {
    it('should fetch payments for invoice IDs', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'pay1' }] } as never);
      const result = await fetchPaymentsForInvoices(['inv1', 'inv2']);
      expect(mockGet).toHaveBeenCalledWith('/finance/payments/by-invoices', {
        params: { invoiceIds: 'inv1,inv2' },
      });
      expect(result).toEqual([{ id: 'pay1' }]);
    });
  });

  // =========================================================================
  // BATCH API
  // =========================================================================

  describe('fetchStudentAttendanceRecords', () => {
    it('should fetch attendance records with date range', async () => {
      mockGet.mockResolvedValue({ data: { data: [{ id: 'ar1' }], meta: { total: 1, page: 1, limit: 100, hasMore: false } } } as never);
      const result = await fetchStudentAttendanceRecords('s1', 't1', '2024-01-01', '2024-01-31');
      expect(mockGet).toHaveBeenCalledWith('/attendance/student/s1/records', {
        params: { fromDate: '2024-01-01', toDate: '2024-01-31', page: 1, limit: 100 },
      });
      expect(result).toEqual([{ id: 'ar1' }]);
    });
  });

  describe('fetchStudentTimetableByClass', () => {
    it('should fetch timetable by class', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'tt1' }] } as never);
      const result = await fetchStudentTimetableByClass('c1');
      expect(mockGet).toHaveBeenCalledWith('/timetables/class/c1/schedule');
      expect(result).toEqual([{ id: 'tt1' }]);
    });
  });

  describe('fetchStudentAnnouncementsWithFilters', () => {
    it('should fetch announcements with classId and limit', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'a1' }] } as never);
      const result = await fetchStudentAnnouncementsWithFilters('t1', { classId: 'c1', limit: 10 });
      expect(mockGet).toHaveBeenCalledWith('/communication/announcements', {
        params: { classId: 'c1', limit: 10 },
      });
      expect(result).toEqual([{ id: 'a1' }]);
    });

    it('should handle no options', async () => {
      mockGet.mockResolvedValue({ data: [] } as never);
      await fetchStudentAnnouncementsWithFilters();
      expect(mockGet).toHaveBeenCalledWith('/communication/announcements', {
        params: { classId: undefined, limit: undefined },
      });
    });

    it('unwraps the paginated announcement contract', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 'page-a1' }],
          meta: { total: 1, page: 1, limit: 10, hasMore: false },
        },
      } as never);
      await expect(fetchStudentAnnouncementsWithFilters('t1', { limit: 10 }))
        .resolves.toEqual([{ id: 'page-a1' }]);
    });
  });

  describe('fetchStudentAssignmentsWithStatus', () => {
    it('uses the JWT-derived student identity and fetches every class assignment page', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'as1' }] } as never);
      const result = await fetchStudentAssignmentsWithStatus('s1', 'c1');
      expect(mockGet).toHaveBeenCalledWith('/assignments', {
        params: { classId: 'c1', limit: 100 },
      });
      expect(result).toEqual([{ id: 'as1' }]);
    });
  });

  describe('fetchAssignmentDetail', () => {
    it('should fetch assignment detail', async () => {
      mockGet.mockResolvedValue({ data: { id: 'as1', title: 'HW1' } } as never);
      const result = await fetchAssignmentDetail('as1');
      expect(mockGet).toHaveBeenCalledWith('/assignments/as1');
      expect(result).toEqual({ id: 'as1', title: 'HW1' });
    });
  });

  describe('fetchLibraryBooksForStudent', () => {
    it('should fetch available library books with search', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'b1' }] } as never);
      const result = await fetchLibraryBooksForStudent('t1', 'math');
      expect(mockGet).toHaveBeenCalledWith('/library/books', { params: { available: true, search: 'math' } });
      expect(result).toEqual([{ id: 'b1' }]);
    });
  });

  describe('fetchStudentBookLoansDetailed', () => {
    it('should fetch detailed book loans', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'bl1' }] } as never);
      const result = await fetchStudentBookLoansDetailed('s1');
      expect(mockGet).toHaveBeenCalledWith('/library/borrowings', { params: { borrowerId: 's1' } });
      expect(result).toEqual([{ id: 'bl1' }]);
    });
  });

  describe('fetchStudentLearningMaterials', () => {
    it('should fetch learning materials for class', async () => {
      mockGet.mockResolvedValue({
        data: { data: [{ id: 'lm1' }], meta: { total: 1, limit: 100, hasMore: false, nextCursor: null } },
      } as never);
      const result = await fetchStudentLearningMaterials('c1');
      expect(mockGet).toHaveBeenCalledWith('/lms/materials/detailed', { params: { classId: 'c1', limit: 100 } });
      expect(result).toEqual([{ id: 'lm1' }]);
    });
  });

  // =========================================================================
  // COMMUNICATIONS
  // =========================================================================

  describe('fetchStudentSchoolAnnouncements', () => {
    it('should fetch school announcements with default limit', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'sa1' }] } as never);
      const result = await fetchStudentSchoolAnnouncements();
      expect(mockGet).toHaveBeenCalledWith('/communication/announcements', {
        params: { type: 'announcement', limit: 50 },
      });
      expect(result).toEqual([{ id: 'sa1' }]);
    });

    it('should accept custom limit', async () => {
      mockGet.mockResolvedValue({ data: [] } as never);
      await fetchStudentSchoolAnnouncements('t1', 20);
      expect(mockGet).toHaveBeenCalledWith('/communication/announcements', {
        params: { type: 'announcement', limit: 20 },
      });
    });

    it('unwraps the server page instead of returning it as a row array', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 'school-a1' }],
          meta: { total: 1, page: 1, limit: 50, hasMore: false },
        },
      } as never);
      await expect(fetchStudentSchoolAnnouncements()).resolves.toEqual([
        { id: 'school-a1' },
      ]);
    });
  });

  describe('fetchStudentMessages', () => {
    it('asks the server for the inbox folder', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 'm1', subject: 'Hello', sender: { id: 'someone-else' } }],
          meta: { total: 1, page: 1, limit: 25, hasMore: false },
        },
      } as never);
      const result = await fetchStudentMessages('p1', 't1', 25);
      expect(mockGet).toHaveBeenCalledWith('/communication/messages', {
        params: { folder: 'inbox', page: 1, limit: 25 },
      });
      expect(result.map((m) => m.id)).toEqual(['m1']);
    });

    it('follows every inbox page instead of returning a capped residue', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'm1' }],
            meta: { total: 2, page: 1, limit: 1, hasMore: true },
          },
        } as never)
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'm2' }],
            meta: { total: 2, page: 2, limit: 1, hasMore: false },
          },
        } as never);

      const result = await fetchStudentMessages('p1', 't1', 1);
      expect(result.map((m) => m.id)).toEqual(['m1', 'm2']);
      expect(mockGet).toHaveBeenNthCalledWith(2, '/communication/messages', {
        params: { folder: 'inbox', page: 2, limit: 1 },
      });
    });

    it('never calls the non-existent /messages/inbox route (F-059)', async () => {
      mockGet.mockResolvedValue({ data: [] } as never);
      await fetchStudentMessages('p1');
      const url = mockGet.mock.calls[0][0] as string;
      expect(url).not.toContain('/inbox');
    });
  });

  // =========================================================================
  // LIBRARY PAGE
  // =========================================================================

  describe('fetchStudentIdByUserIdForLibrary', () => {
    it('should fetch student ID for library', async () => {
      mockGet.mockResolvedValue({ data: { id: 's1' } } as never);
      const result = await fetchStudentIdByUserIdForLibrary('u1');
      expect(mockGet).toHaveBeenCalledWith('/students/by-profile/u1/id');
      expect(result).toEqual({ id: 's1' });
    });
  });

  describe('fetchBorrowedBooksWithDetails', () => {
    it('should fetch borrowed books with details', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'bb1' }] } as never);
      const result = await fetchBorrowedBooksWithDetails('s1');
      expect(mockGet).toHaveBeenCalledWith('/library/borrowings', { params: { borrowerId: 's1' } });
      expect(result).toEqual([{ id: 'bb1' }]);
    });
  });

  // =========================================================================
  // MATERIALS PAGE
  // =========================================================================

  describe('fetchStudentWithEnrollmentsForMaterials', () => {
    it('should fetch student with enrollments', async () => {
      mockGet.mockResolvedValue({ data: { id: 's1' } } as never);
      const result = await fetchStudentWithEnrollmentsForMaterials('p1');
      expect(mockGet).toHaveBeenCalledWith('/students/by-profile/p1/with-enrollments');
      expect(result).toEqual({ id: 's1' });
    });
  });

  describe('fetchEnrolledSubjectsFromTimetable', () => {
    it('uses the canonical class-subject routes and deduplicates subjects', async () => {
      mockGet
        .mockResolvedValueOnce({ data: [{ id: 'sub1' }, { id: 'shared' }] } as never)
        .mockResolvedValueOnce({ data: [{ id: 'shared' }, { id: 'sub2' }] } as never);
      const result = await fetchEnrolledSubjectsFromTimetable(['c1', 'c2']);
      expect(mockGet).toHaveBeenNthCalledWith(1, '/classes/c1/subjects');
      expect(mockGet).toHaveBeenNthCalledWith(2, '/classes/c2/subjects');
      expect(result).toEqual([{ id: 'sub1' }, { id: 'shared' }, { id: 'sub2' }]);
    });

    it('should return empty array for no classIds', async () => {
      const result = await fetchEnrolledSubjectsFromTimetable([]);
      expect(mockGet).not.toHaveBeenCalled();
      expect(result).toEqual([]);
    });
  });

  describe('fetchCourseMaterialsForStudent', () => {
    it('should fetch course materials', async () => {
      const page = { data: [{ id: 'cm1' }], meta: { total: 1, limit: 100, hasMore: false, nextCursor: null } };
      mockGet.mockResolvedValue({ data: page } as never);
      const result = await fetchCourseMaterialsForStudent(['c1', 'c2']);
      expect(mockGet).toHaveBeenCalledWith('/academic/materials/by-courses', {
        params: { courseIds: 'c1,c2' },
      });
      expect(result).toEqual(page);
    });
  });

  // =========================================================================
  // ACTIVITY LOG
  // =========================================================================

  describe('fetchStudentActivities', () => {
    it('should fetch student activities', async () => {
      const activities = [{ id: 'act1', type: 'grade', description: 'Got A', timestamp: '2024-01-01' }];
      mockGet.mockResolvedValue({ data: activities } as never);
      const result = await fetchStudentActivities('s1');
      expect(mockGet).toHaveBeenCalledWith('/students/s1/activities');
      expect(result).toEqual(activities);
    });

    it('should return empty array on error', async () => {
      mockGet.mockRejectedValue(new Error('Network error'));
      const result = await fetchStudentActivities('s1');
      expect(result).toEqual([]);
    });
  });

  // =========================================================================
  // PARENT HELPERS
  // =========================================================================

  describe('fetchClassParents', () => {
    it('should fetch parents for a class', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'p1', full_name: 'Parent One' }] } as never);
      const result = await fetchClassParents('c1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/classes/c1/parents');
      expect(result).toEqual([{ id: 'p1', full_name: 'Parent One' }]);
    });

    it('should return empty array for empty classId', async () => {
      const result = await fetchClassParents('');
      expect(mockGet).not.toHaveBeenCalled();
      expect(result).toEqual([]);
    });
  });

  describe('fetchAllParents', () => {
    it('should fetch all parents for a school', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'p1' }] } as never);
      const result = await fetchAllParents('school1');
      expect(mockGet).toHaveBeenCalledWith('/organization/schools/school1/parents');
      expect(result).toEqual([{ id: 'p1' }]);
    });

    it('should return empty array for empty schoolId', async () => {
      const result = await fetchAllParents('');
      expect(mockGet).not.toHaveBeenCalled();
      expect(result).toEqual([]);
    });
  });

  // =========================================================================
  // TRANSCRIPT
  // =========================================================================

  describe('fetchStudentTranscriptInfo', () => {
    it('should fetch transcript info', async () => {
      const info = { name: 'John', admissionNumber: 'A1', class: '10A', stream: 'Science' };
      mockGet.mockResolvedValue({ data: info } as never);
      const result = await fetchStudentTranscriptInfo('s1');
      expect(mockGet).toHaveBeenCalledWith('/students/s1/transcript-info');
      expect(result).toEqual(info);
    });

    it('should return null on error', async () => {
      mockGet.mockRejectedValue(new Error('Not found'));
      const result = await fetchStudentTranscriptInfo('s1');
      expect(result).toBeNull();
    });
  });

  describe('fetchStudentTranscriptHistory', () => {
    it('should fetch one page of transcript history', async () => {
      const page = { data: [{ term: 'T1', grades: [] }], meta: { total: 1, limit: 100, hasMore: false, nextCursor: null } };
      mockGet.mockResolvedValue({ data: page } as never);
      const result = await fetchStudentTranscriptHistory('s1');
      expect(mockGet).toHaveBeenCalledWith('/students/s1/transcript-history');
      expect(result).toEqual(page);
    });
  });
});
