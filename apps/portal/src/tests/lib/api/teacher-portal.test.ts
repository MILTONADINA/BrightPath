/**
 * Tests for teacher-portal.ts API service layer
 *
 * Mocks backendApi and tests teacherPortalService methods.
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
import { teacherPortalService } from '@/lib/api/teacher-portal';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);

describe('teacherPortalService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================================================================
  // getStaffId
  // ============================================================================

  describe('getStaffId', () => {
    it('returns staff id when found', async () => {
      mockGet.mockResolvedValue({ data: { id: 'staff-123' } });
      const result = await teacherPortalService.getStaffId('user-1');
      expect(mockGet).toHaveBeenCalledWith('/staff/by-user/user-1');
      expect(result).toBe('staff-123');
    });

    it('returns null when no staff record found', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await teacherPortalService.getStaffId('user-unknown');
      expect(result).toBeNull();
    });
  });

  // ============================================================================
  // getTeacherClasses
  // ============================================================================

  describe('getTeacherClasses', () => {
    /**
     * The fixture below is the shape the ENDPOINT sends: raw
     * `timetable_entries` rows, distinct on (class_section, subject). The old
     * fixture was already class-shaped — `{ id, name, studentCount, courses }`
     * — so the missing mapping was invisible here, while My Classes crashed on
     * `classData.courses.map(...)` for any teacher with a timetable entry.
     */
    const timetableRows = [
      {
        class_section_id: 'sec-1',
        subject_id: 'sub-math',
        class_sections: { id: 'sec-1', name: 'Form 1A', grade_levels: { name: 'Form 1' } },
        subjects: { id: 'sub-math', name: 'Mathematics', code: 'MATH' },
      },
      {
        class_section_id: 'sec-2',
        subject_id: 'sub-math',
        class_sections: { id: 'sec-2', name: 'Form 2B', grade_levels: { name: 'Form 2' } },
        subjects: { id: 'sub-math', name: 'Mathematics', code: 'MATH' },
      },
    ];

    it('REGRESSION: maps timetable rows into the shape the page reads', async () => {
      mockGet.mockResolvedValue({ data: timetableRows });
      mockPost.mockResolvedValue({ data: { 'sec-1': 30, 'sec-2': 25 } });

      const result = await teacherPortalService.getTeacherClasses('staff-1', 'tenant-1');

      expect(mockGet).toHaveBeenCalledWith('/teacher/classes');
      expect(mockPost).toHaveBeenCalledWith('/teacher/classes/student-count', {
        classIds: ['sec-1', 'sec-2'],
      });
      expect(result).toHaveLength(2);
      expect(result[0].name).toBe('Form 1A');
      expect(result[0].studentCount).toBe(30);
      // The exact expression that threw.
      expect(result[0].courses.map((c) => c.code)).toEqual(['MATH']);
    });

    it('propagates a failed class-count read instead of inventing zero students', async () => {
      mockGet.mockResolvedValue({ data: timetableRows });
      mockPost.mockRejectedValue(new Error('boom'));
      await expect(
        teacherPortalService.getTeacherClasses('staff-1', 'tenant-1'),
      ).rejects.toThrow('boom');
    });

    it('returns empty array when no classes', async () => {
      mockGet.mockResolvedValue({ data: [] });
      const result = await teacherPortalService.getTeacherClasses('staff-1', 'tenant-1');
      expect(result).toEqual([]);
      // No section ids means no reason to ask for counts.
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  // ============================================================================
  // getClassRoster
  // ============================================================================

  describe('getClassRoster', () => {
    it('returns students in a class', async () => {
      const students = [
        { id: 'stu1', admission_number: 'ADM001', profiles: { full_name: 'Alice K.' } },
        { id: 'stu2', admission_number: 'ADM002', profiles: null },
      ];
      mockGet.mockResolvedValue({ data: students });
      const result = await teacherPortalService.getClassRoster('class-1', 'tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/classes/class-1/roster');
      expect(result).toHaveLength(2);
      expect(result[0].admission_number).toBe('ADM001');
    });
  });

  // ============================================================================
  // getCurrentTerm
  // ============================================================================

  describe('getCurrentTerm', () => {
    it('returns the current term', async () => {
      mockGet.mockResolvedValue({ data: { id: 'term-1', name: 'Term 1 2026' } });
      const result = await teacherPortalService.getCurrentTerm('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/term');
      expect(result).toEqual({ id: 'term-1', name: 'Term 1 2026' });
    });

    it('returns null when no current term', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await teacherPortalService.getCurrentTerm('tenant-1');
      expect(result).toBeNull();
    });
  });

  // ============================================================================
  // getTermAssessments
  // ============================================================================

  describe('getTermAssessments', () => {
    it('fetches assessments for a term', async () => {
      const assessments = [
        { id: 'a1', name: 'CAT 1', type: 'cat', max_marks: 30, due_date: null, is_published: true },
      ];
      mockGet.mockResolvedValue({ data: assessments });
      const result = await teacherPortalService.getTermAssessments('tenant-1', 'term-1');
      expect(mockGet).toHaveBeenCalledWith('/assessments', { params: { termId: 'term-1' } });
      expect(result[0].name).toBe('CAT 1');
    });
  });

  // ============================================================================
  // getLMSStats
  // ============================================================================

  describe('getLMSStats', () => {
    it('maps the JWT-derived /teacher/lms/stats response into the LMSStats shape', async () => {
      mockGet.mockResolvedValue({
        data: {
          assignments: 10,
          pendingSubmissions: 3,
          gradedSubmissions: 6,
          forumPosts: 2,
          materials: 15,
        },
      });
      const result = await teacherPortalService.getLMSStats('user-1', 'tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/lms/stats');
      expect(result.totalAssignments).toBe(10);
      expect(result.pendingSubmissions).toBe(3);
      expect(result.totalForums).toBe(2);
      expect(result.totalMaterials).toBe(15);
      expect(result.gradedSubmissions).toBe(6);
      expect(result.recentActivity).toBe(0);
    });
  });

  // ============================================================================
  // getGradesForAssessments
  // ============================================================================

  describe('getGradesForAssessments', () => {
    it('returns grades when assessment IDs provided', async () => {
      const grades = [
        { score: 85, percentage: 85, assessment_id: 'a1' },
        { score: null, percentage: null, assessment_id: 'a2' },
      ];
      mockGet.mockResolvedValue({ data: grades });
      const result = await teacherPortalService.getGradesForAssessments(['a1', 'a2']);
      expect(mockGet).toHaveBeenCalledWith('/grades/by-assessments', {
        params: { assessmentIds: 'a1,a2' },
      });
      expect(result).toHaveLength(2);
    });

    it('returns empty array when no assessment IDs provided', async () => {
      const result = await teacherPortalService.getGradesForAssessments([]);
      expect(mockGet).not.toHaveBeenCalled();
      expect(result).toEqual([]);
    });
  });

  // ============================================================================
  // getTeacherClassSubjects
  // ============================================================================

  describe('getTeacherClassSubjects', () => {
    it('maps analytics/classes pairs into combos', async () => {
      // Real /teacher/analytics/classes payload: distinct (class, subject) pairs
      // in snake_case. The service maps them to camelCase combos the page reads.
      mockGet.mockResolvedValue({
        data: [
          { class_id: 'c1', class_name: 'Form 1A', subject_id: 'co1', subject_name: 'Math' },
        ],
      });
      const result = await teacherPortalService.getTeacherClassSubjects('staff-1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/analytics/classes');
      expect(result).toEqual([
        { classId: 'c1', className: 'Form 1A', courseId: 'co1', courseName: 'Math', courseCode: '' },
      ]);
    });

    it('coalesces null class/subject names to empty strings', async () => {
      mockGet.mockResolvedValue({
        data: [{ class_id: 'c2', class_name: null, subject_id: 'co2', subject_name: null }],
      });
      const result = await teacherPortalService.getTeacherClassSubjects('staff-1');
      expect(result[0].className).toBe('');
      expect(result[0].courseName).toBe('');
    });
  });

  // ============================================================================
  // getRecentLMSAssignments
  // ============================================================================

  describe('getRecentLMSAssignments', () => {
    it('fetches recent assignments from the JWT-derived endpoint with default limit', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await teacherPortalService.getRecentLMSAssignments('user-1', 'tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/assignments/recent', {
        params: { limit: 5 },
      });
    });

    it('respects custom limit', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await teacherPortalService.getRecentLMSAssignments('user-1', 'tenant-1', 10);
      expect(mockGet).toHaveBeenCalledWith('/teacher/assignments/recent', {
        params: { limit: 10 },
      });
    });
  });

  // ============================================================================
  // getForumActivity
  // ============================================================================

  describe('getForumActivity', () => {
    it('degrades gracefully to an empty list without hitting a non-existent endpoint', async () => {
      const result = await teacherPortalService.getForumActivity('user-1', 'tenant-1', 5);
      expect(mockGet).not.toHaveBeenCalled();
      expect(result).toEqual([]);
    });
  });

  // ============================================================================
  // getClassStudentCount
  // ============================================================================

  describe('getClassStudentCount', () => {
    it('returns student count for class', async () => {
      mockGet.mockResolvedValue({ data: { count: 42 } });
      const result = await teacherPortalService.getClassStudentCount('tenant-1', 'class-1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/classes/class-1/count');
      expect(result).toBe(42);
    });
  });

  // ============================================================================
  // getTeacherAssignmentStats
  // ============================================================================

  describe('getTeacherAssignmentStats', () => {
    it('returns assignment stats for teacher', async () => {
      const stats = { total: 20, graded: 15, pending: 3, submitted: 18, overdue: 2 };
      mockGet.mockResolvedValue({ data: stats });
      const result = await teacherPortalService.getTeacherAssignmentStats('user-1', 'tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/user-1/assignment-stats');
      expect(result.total).toBe(20);
      expect(result.overdue).toBe(2);
    });
  });

  // ============================================================================
  // getTerms
  // ============================================================================

  describe('getTerms', () => {
    it('returns all terms', async () => {
      const terms = [
        { id: 't1', name: 'Term 1', is_current: true },
        { id: 't2', name: 'Term 2', is_current: false },
      ];
      mockGet.mockResolvedValue({ data: { data: terms } });
      const result = await teacherPortalService.getTerms('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/academic/terms');
      expect(result).toHaveLength(2);
      expect(result[0].is_current).toBe(true);
    });
  });

  // ============================================================================
  // getGradeCountsByAssessment
  // ============================================================================

  describe('getGradeCountsByAssessment', () => {
    it('returns a Map of grade counts', async () => {
      mockGet.mockResolvedValue({ data: { a1: 25, a2: 30 } });
      const result = await teacherPortalService.getGradeCountsByAssessment('tenant-1', 'class-1', 'subject-1');
      expect(mockGet).toHaveBeenCalledWith('/grades/counts', {
        params: { classSectionId: 'class-1', subjectId: 'subject-1' },
      });
      expect(result).toBeInstanceOf(Map);
      expect(result.get('a1')).toBe(25);
      expect(result.get('a2')).toBe(30);
    });
  });

  // ============================================================================
  // getTeacherCourses
  // ============================================================================

  describe('getTeacherCourses', () => {
    it('returns courses available for teacher', async () => {
      const courses = [
        { id: 'co1', name: 'Mathematics', code: 'MTH101', classes: [{ id: 'c1', name: 'Form 1A' }] },
      ];
      mockGet.mockResolvedValue({ data: { data: courses } });
      const result = await teacherPortalService.getTeacherCourses('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/academic/courses');
      expect(result[0].code).toBe('MTH101');
    });
  });

  // ============================================================================
  // getClassEnrollments
  // ============================================================================

  describe('getClassEnrollments', () => {
    it('returns enrollments for a class section', async () => {
      const enrollments = [{ student_id: 's1' }, { student_id: 's2' }];
      mockGet.mockResolvedValue({ data: enrollments });
      const result = await teacherPortalService.getClassEnrollments('class-1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/classes/class-1/enrollments');
      expect(result).toHaveLength(2);
    });
  });

  // ============================================================================
  // getAssessments
  // ============================================================================

  describe('getAssessments', () => {
    // The server ALWAYS answers with the cursor envelope (the controller passes
    // a caller unconditionally, so findReadableAssessments runs). Returning
    // `data` verbatim gave the caller an object whose `.length` is undefined.
    it('unwraps the { success, data, meta } cursor envelope', async () => {
      mockGet.mockResolvedValue({
        data: {
          success: true,
          data: [{ id: 'a1', max_marks: 100 }, { id: 'a2', max_marks: 50 }],
          meta: { total: 2, limit: 100, hasMore: false, nextCursor: null },
        },
      });
      const result = await teacherPortalService.getAssessments({
        classId: 'c1',
        subjectId: 's1',
      });
      expect(result).toHaveLength(2);
      expect(result[0].max_marks).toBe(100);
    });

    it('scopes the query to the given class + subject', async () => {
      mockGet.mockResolvedValue({ data: { data: [] } });
      await teacherPortalService.getAssessments({ classId: 'c1', subjectId: 's1' });
      expect(mockGet).toHaveBeenCalledWith('/assessments', {
        params: { classId: 'c1', subjectId: 's1', limit: 100 },
      });
    });

    it('omits absent filters and still tolerates a bare array', async () => {
      const assessments = [{ id: 'a1', max_marks: 100 }];
      mockGet.mockResolvedValue({ data: assessments });
      const result = await teacherPortalService.getAssessments();
      expect(mockGet).toHaveBeenCalledWith('/assessments', {
        params: { limit: 100 },
      });
      expect(result).toEqual(assessments);
    });
  });

  // ============================================================================
  // Error propagation
  // ============================================================================

  describe('error propagation', () => {
    it('propagates errors from backendApi', async () => {
      mockGet.mockRejectedValue(new Error('Network error'));
      await expect(teacherPortalService.getTeacherClasses('staff-1', 'tenant-1')).rejects.toThrow('Network error');
    });
  });
});
