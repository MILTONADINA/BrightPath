/**
 * Tests for teacher.ts API service layer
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

vi.mock('@/lib/services/storageService', () => ({
  uploadCourseMaterial: vi.fn().mockResolvedValue({ fileId: 'file-1', fileName: 'test.pdf' }),
  // INV-STORAGE-006: run the attach once; retry policy is unit tested elsewhere.
  attachWhenReady: (attach: () => Promise<unknown>) => attach(),
}));

import { backendApi } from '@/lib/api/backendApi';
import { uploadCourseMaterial as uploadCourseMaterialFile } from '@/lib/services/storageService';
import {
  fetchStaffRecord,
  fetchTeacherClasses,
  fetchTeacherClassSubjects,
  fetchTeacherTodayTimetable,
  fetchTeacherStats,
  fetchLMSStats,
  fetchTeacherAssignments,
  fetchRecentAssignments,
  fetchRecentSubmissions,
  fetchClassEnrollments,
  fetchClassGrades,
  fetchCurrentTerm,
  fetchTeacherMaterials,
  fetchTeacherStudents,
  fetchTeacherMessages,
  fetchHomeworkAssignments,
  createHomeworkAssignment,
  fetchTeacherClassesFromTimetable,
  fetchStudentCountForClasses,
  fetchTeacherClassesWithDetails,
  fetchClassRoster,
  fetchTeacherSubjectsFromTimetable,
  fetchTeacherMaterialsWithCourses,
  deleteCourseMaterial,
  uploadCourseMaterial,
  fetchLMSDashboardStats,
  fetchLMSRecentAssignments,
  fetchLMSForumActivity,
  fetchTeacherClassSubjectCombos,
  fetchTeacherClassPerformance,
  fetchTeacherAssignmentStats,
  fetchTeacherClassesAndSubjects,
  fetchCurrentTermBySchool,
  fetchTeacherAssessmentsList,
  createTeacherAssessment,
  deleteTeacherAssessment,
  fetchTeacherCourses,
  fetchTerms,
  fetchTermAssessments,
  fetchGradeStatus,
  fetchClassStudentCount,
  fetchAssessmentDetail,
  fetchGradeRoster,
  saveGrades,
  fetchClassParents,
  fetchAllParents,
  fetchNotificationHistory,
  fetchCATs,
  fetchParentProfilesByIds,
  fetchClassPerformanceData,
  fetchGradingTasks,
  fetchUpcomingClassesToday,
  fetchExamSlots,
  saveExamSlot,
  deleteExamSlotById,
} from '@/lib/api/teacher';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);
const mockPatch = vi.mocked(backendApi.patch);
const mockDelete = vi.mocked(backendApi.delete);

describe('Teacher API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================================================================
  // TEACHER PROFILE & CLASSES
  // ============================================================================

  describe('fetchStaffRecord', () => {
    it('should get staff profile', async () => {
      mockGet.mockResolvedValue({ data: { id: 'staff1' } });
      const res = await fetchStaffRecord();
      expect(mockGet).toHaveBeenCalledWith('/teacher/profile');
      expect(res).toEqual({ id: 'staff1' });
    });
  });

  describe('fetchTeacherClasses', () => {
    it('should get teacher classes', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'tc1' }] });
      const res = await fetchTeacherClasses();
      expect(mockGet).toHaveBeenCalledWith('/teacher/classes');
      expect(res).toEqual([{ id: 'tc1' }]);
    });
  });

  describe('fetchTeacherClassSubjects', () => {
    it('should get class subjects', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'cs1' }] });
      const res = await fetchTeacherClassSubjects();
      expect(mockGet).toHaveBeenCalledWith('/teacher/classes');
      expect(res).toEqual([{ id: 'cs1' }]);
    });
  });

  describe('fetchTeacherTodayTimetable', () => {
    it('should get timetable with date', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'tt1' }] });
      const res = await fetchTeacherTodayTimetable('2026-04-07');
      expect(mockGet).toHaveBeenCalledWith('/teacher/timetable', {
        params: { date: '2026-04-07' },
      });
      expect(res).toEqual([{ id: 'tt1' }]);
    });

    it('should get timetable without date', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchTeacherTodayTimetable();
      expect(mockGet).toHaveBeenCalledWith('/teacher/timetable', {
        params: undefined,
      });
    });
  });

  // ============================================================================
  // STATS
  // ============================================================================

  describe('fetchTeacherStats', () => {
    it('should get stats', async () => {
      const stats = { classCount: 5, studentCount: 150, pendingAssignments: 3, upcomingClasses: 2 };
      mockGet.mockResolvedValue({ data: stats });
      const res = await fetchTeacherStats();
      expect(mockGet).toHaveBeenCalledWith('/teacher/stats');
      expect(res).toEqual(stats);
    });
  });

  describe('fetchLMSStats', () => {
    it('should get LMS stats', async () => {
      const stats = { assignments: 10, pendingSubmissions: 5, forumPosts: 20, materials: 15 };
      mockGet.mockResolvedValue({ data: stats });
      const res = await fetchLMSStats();
      expect(mockGet).toHaveBeenCalledWith('/teacher/lms/stats');
      expect(res).toEqual(stats);
    });
  });

  // ============================================================================
  // ASSIGNMENTS & GRADES
  // ============================================================================

  describe('fetchTeacherAssignments', () => {
    it('should get assignments', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'a1', title: 'Homework 1' }] });
      const res = await fetchTeacherAssignments();
      expect(mockGet).toHaveBeenCalledWith('/teacher/assignments');
      expect(res).toEqual([{ id: 'a1', title: 'Homework 1' }]);
    });
  });

  describe('fetchRecentAssignments', () => {
    it('should get recent assignments with default limit', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchRecentAssignments();
      expect(mockGet).toHaveBeenCalledWith('/teacher/assignments/recent', {
        params: { limit: 5 },
      });
    });

    it('should respect custom limit', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchRecentAssignments(10);
      expect(mockGet).toHaveBeenCalledWith('/teacher/assignments/recent', {
        params: { limit: 10 },
      });
    });
  });

  describe('fetchRecentSubmissions', () => {
    it('should get recent submissions', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchRecentSubmissions(5);
      expect(mockGet).toHaveBeenCalledWith('/teacher/submissions/recent', {
        params: { limit: 5 },
      });
    });
  });

  describe('fetchClassEnrollments', () => {
    it('should get enrollments for class', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'e1' }] });
      const res = await fetchClassEnrollments('c1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/classes/c1/enrollments');
      expect(res).toEqual([{ id: 'e1' }]);
    });
  });

  describe('fetchClassGrades', () => {
    it('should get grades with term', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'g1' }] });
      const res = await fetchClassGrades('c1', 's1', 't1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/classes/c1/subjects/s1/grades', {
        params: { termId: 't1' },
      });
      expect(res).toEqual([{ id: 'g1' }]);
    });

    it('should get grades without term', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchClassGrades('c1', 's1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/classes/c1/subjects/s1/grades', {
        params: undefined,
      });
    });
  });

  describe('fetchCurrentTerm', () => {
    it('should get current term', async () => {
      const term = { id: 't1', name: 'Term 1', start_date: '2026-01-01', end_date: '2026-04-30' };
      mockGet.mockResolvedValue({ data: term });
      const res = await fetchCurrentTerm();
      expect(mockGet).toHaveBeenCalledWith('/teacher/term');
      expect(res).toEqual(term);
    });
  });

  // ============================================================================
  // MATERIALS
  // ============================================================================

  describe('fetchTeacherMaterials', () => {
    it('should get materials', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'm1' }] });
      const res = await fetchTeacherMaterials();
      expect(mockGet).toHaveBeenCalledWith('/teacher/materials');
      expect(res).toEqual([{ id: 'm1' }]);
    });
  });

  // ============================================================================
  // STUDENTS & MESSAGES
  // ============================================================================

  describe('fetchTeacherStudents', () => {
    it('should get students', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 's1' }] });
      const res = await fetchTeacherStudents();
      expect(mockGet).toHaveBeenCalledWith('/teacher/students');
      expect(res).toEqual([{ id: 's1' }]);
    });
  });

  describe('fetchTeacherMessages', () => {
    it('should get messages with limit', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'm1' }] });
      const res = await fetchTeacherMessages(10);
      expect(mockGet).toHaveBeenCalledWith('/teacher/messages', {
        params: { limit: 10 },
      });
      expect(res).toEqual([{ id: 'm1' }]);
    });
  });

  // ============================================================================
  // HOMEWORK
  // ============================================================================

  describe('fetchHomeworkAssignments', () => {
    it('should get homework with classId filter', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'h1' }] });
      const res = await fetchHomeworkAssignments('t1', 'c1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/homework', {
        params: { classId: 'c1' },
      });
      expect(res).toEqual([{ id: 'h1' }]);
    });
  });

  describe('createHomeworkAssignment', () => {
    it('should create homework', async () => {
      const homework = { class_id: 'c1', subject_id: 's1', title: 'HW1' };
      mockPost.mockResolvedValue({ data: { id: 'h1', ...homework } });
      const res = await createHomeworkAssignment(homework);
      expect(mockPost).toHaveBeenCalledWith('/teacher/homework', homework);
      expect(res.id).toBe('h1');
    });
  });

  // ============================================================================
  // TIMETABLE & CLASSES EXTENDED
  // ============================================================================

  describe('fetchTeacherClassesFromTimetable', () => {
    // R99: repointed from the dead /teacher/classes/timetable (404) to the live
    // /teacher/classes; maps timetable rows → class list, de-duped by section.
    it('should derive distinct classes from /teacher/classes', async () => {
      mockGet.mockResolvedValue({
        data: [
          {
            class_section_id: 'cs1',
            class_sections: {
              id: 'cs1',
              name: 'Grade 5A',
              grade_levels: { name: 'Grade 5' },
            },
            subjects: { name: 'Math' },
          },
          {
            class_section_id: 'cs1', // same section, 2nd subject → de-duped
            class_sections: {
              id: 'cs1',
              name: 'Grade 5A',
              grade_levels: { name: 'Grade 5' },
            },
            subjects: { name: 'English' },
          },
        ],
      });
      const res = await fetchTeacherClassesFromTimetable('staff1', 't1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/classes');
      expect(res).toEqual([
        {
          id: 'cs1',
          class_id: 'cs1',
          class_name: 'Grade 5A',
          name: 'Grade 5A',
          grade_level: 'Grade 5',
          subject_name: 'Math',
        },
      ]);
    });
  });

  describe('fetchStudentCountForClasses', () => {
    it('should post class IDs and get counts', async () => {
      mockPost.mockResolvedValue({ data: { c1: 30, c2: 25 } });
      const res = await fetchStudentCountForClasses(['c1', 'c2']);
      expect(mockPost).toHaveBeenCalledWith('/teacher/classes/student-count', {
        classIds: ['c1', 'c2'],
      });
      expect(res).toEqual({ c1: 30, c2: 25 });
    });
  });

  // ============================================================================
  // MY CLASSES EXTENDED
  // ============================================================================

  describe('fetchTeacherClassesWithDetails', () => {
    it('should get classes with details', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'tc1', student_count: 30 }] });
      const res = await fetchTeacherClassesWithDetails('u1', 't1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/my-classes');
      expect(res).toEqual([{ id: 'tc1', student_count: 30 }]);
    });
  });

  describe('fetchClassRoster', () => {
    it('should get class roster', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'r1' }] });
      const res = await fetchClassRoster('c1', 't1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/classes/c1/roster');
      expect(res).toEqual([{ id: 'r1' }]);
    });
  });

  // ============================================================================
  // MATERIALS EXTENDED
  // ============================================================================

  describe('fetchTeacherSubjectsFromTimetable', () => {
    it('should get subjects', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'sub1' }] });
      const res = await fetchTeacherSubjectsFromTimetable('u1', 't1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/subjects');
      expect(res).toEqual([{ id: 'sub1' }]);
    });
  });

  describe('fetchTeacherMaterialsWithCourses', () => {
    it('should get materials with courses', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'm1' }] });
      const res = await fetchTeacherMaterialsWithCourses('u1', 't1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/materials/with-courses', {
        params: { page: 1, limit: 100 },
      });
      expect(res).toEqual([{ id: 'm1' }]);
    });
  });

  describe('deleteCourseMaterial', () => {
    it('should delete material', async () => {
      mockDelete.mockResolvedValue({ data: undefined });
      await deleteCourseMaterial({ materialId: 'm1' });
      // Real route: @Controller('course-materials') + @Delete(':id').
      expect(mockDelete).toHaveBeenCalledWith('/course-materials/m1');
    });
  });

  describe('uploadCourseMaterial', () => {
    it('should upload the file via storageService then POST metadata to /course-materials', async () => {
      const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });
      const result = { id: 'm1' };
      mockPost.mockResolvedValue({ data: result });

      const res = await uploadCourseMaterial({
        file,
        metadata: {
          title: 'Test',
          description: 'Desc',
          category: 'notes',
          course_id: 'c1',
          class_id: null,
          is_published: true,
          // term_id / published_at / uploaded_by are accepted for call-site
          // compat but must NOT reach the (whitelisted) POST body.
          term_id: 'term1',
          published_at: '2026-06-19T00:00:00.000Z',
          uploaded_by: 'u1',
        },
      });

      // 1. File goes through the served presigned-URL storage flow.
      expect(uploadCourseMaterialFile).toHaveBeenCalledWith('', file);

      // 2. Metadata POSTs to the ONLY served material-create route.
      expect(mockPost).toHaveBeenCalledTimes(1);
      const [url, body] = mockPost.mock.calls[0];
      expect(url).toBe('/course-materials');
      expect(body).toEqual({
        title: 'Test',
        description: 'Desc',
        course_id: 'c1',
        class_id: undefined,
        category: 'notes',
        file_name: 'test.pdf',
        file_id: 'file-1',
        file_type: 'application/pdf',
        file_size: file.size,
        is_published: true,
      });
      // Non-whitelisted keys must be absent (forbidNonWhitelisted → 400).
      expect(body).not.toHaveProperty('term_id');
      expect(body).not.toHaveProperty('published_at');
      expect(body).not.toHaveProperty('uploaded_by');
      expect(body).not.toHaveProperty('tenant_id');
      expect(res).toEqual(result);
    });
  });

  // ============================================================================
  // LMS DASHBOARD
  // ============================================================================

  describe('fetchLMSDashboardStats', () => {
    it('should get LMS dashboard stats', async () => {
      mockGet.mockResolvedValue({ data: { assignments: 5 } });
      const res = await fetchLMSDashboardStats('u1', 't1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/lms/dashboard');
      expect(res).toEqual({ assignments: 5 });
    });
  });

  describe('fetchLMSRecentAssignments', () => {
    it('should get recent LMS assignments', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchLMSRecentAssignments('u1', 't1', 3);
      expect(mockGet).toHaveBeenCalledWith('/teacher/lms/assignments/recent', { params: { limit: 3 } });
    });
  });

  describe('fetchLMSForumActivity', () => {
    it('should get forum activity', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchLMSForumActivity('u1', 't1', 3);
      expect(mockGet).toHaveBeenCalledWith('/teacher/lms/forum/recent', { params: { limit: 3 } });
    });
  });

  // ============================================================================
  // ANALYTICS
  // ============================================================================

  describe('fetchTeacherClassSubjectCombos', () => {
    it('should get class-subject combos', async () => {
      mockGet.mockResolvedValue({ data: [{ class_id: 'c1' }] });
      const res = await fetchTeacherClassSubjectCombos('u1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/analytics/classes');
      expect(res).toEqual([{ class_id: 'c1' }]);
    });
  });

  describe('fetchTeacherClassPerformance', () => {
    it('should get performance data', async () => {
      mockGet.mockResolvedValue({ data: [{ class_id: 'c1', average_score: 75 }] });
      const res = await fetchTeacherClassPerformance('u1', 't1', []);
      expect(mockGet).toHaveBeenCalledWith('/teacher/analytics/performance');
      expect(res[0].average_score).toBe(75);
    });
  });

  describe('fetchTeacherAssignmentStats', () => {
    it('should get assignment stats', async () => {
      mockGet.mockResolvedValue({ data: { total: 10, graded: 8, pending: 2 } });
      const res = await fetchTeacherAssignmentStats('u1', 't1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/analytics/assignment-stats');
      expect(res).toEqual({ total: 10, graded: 8, pending: 2 });
    });
  });

  // ============================================================================
  // ASSESSMENTS
  // ============================================================================

  describe('fetchTeacherClassesAndSubjects', () => {
    it('should get classes and subjects', async () => {
      mockGet.mockResolvedValue({ data: { classes: [], subjects: [] } });
      const res = await fetchTeacherClassesAndSubjects('u1', 't1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/classes-subjects');
      expect(res).toEqual({ classes: [], subjects: [] });
    });
  });

  describe('fetchCurrentTermBySchool', () => {
    it('should get current term', async () => {
      mockGet.mockResolvedValue({ data: { id: 't1' } });
      const res = await fetchCurrentTermBySchool('s1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/term');
      expect(res).toEqual({ id: 't1' });
    });
  });

  describe('fetchTeacherAssessmentsList', () => {
    it('should get assessments list', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'a1' }] });
      const res = await fetchTeacherAssessmentsList('u1', 't1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/assessments');
      expect(res).toEqual([{ id: 'a1' }]);
    });
  });

  describe('createTeacherAssessment', () => {
    it('should create assessment', async () => {
      const params = { title: 'Test', type: 'exam', class_id: 'c1', subject_id: 's1' };
      mockPost.mockResolvedValue({ data: { id: 'a1', ...params } });
      const res = await createTeacherAssessment(params);
      expect(mockPost).toHaveBeenCalledWith('/teacher/assessments', params);
      expect(res.id).toBe('a1');
    });
  });

  describe('deleteTeacherAssessment', () => {
    it('should delete assessment', async () => {
      mockDelete.mockResolvedValue({ data: undefined });
      await deleteTeacherAssessment('a1');
      expect(mockDelete).toHaveBeenCalledWith('/teacher/assessments/a1');
    });
  });

  // ============================================================================
  // GRADE ENTRY
  // ============================================================================

  describe('fetchTeacherCourses', () => {
    it('should get courses', async () => {
      mockGet.mockResolvedValue({ data: [{ course_id: 'co1' }] });
      const res = await fetchTeacherCourses('t1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/courses');
      expect(res).toEqual([{ course_id: 'co1' }]);
    });
  });

  describe('fetchTerms', () => {
    it('should get terms', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'tm1' }] });
      const res = await fetchTerms('t1');
      expect(mockGet).toHaveBeenCalledWith('/academic/terms');
      expect(res).toEqual([{ id: 'tm1' }]);
    });
  });

  describe('fetchTermAssessments', () => {
    it('should get term assessments', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'ta1' }] });
      const res = await fetchTermAssessments('t1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/term-assessments');
      expect(res).toEqual([{ id: 'ta1' }]);
    });
  });

  describe('fetchGradeStatus', () => {
    it('should get grade status', async () => {
      mockGet.mockResolvedValue({ data: { graded: 25, total: 30 } });
      const res = await fetchGradeStatus('t1', 'c1', 's1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/grade-status');
      expect(res).toEqual({ graded: 25, total: 30 });
    });
  });

  describe('fetchClassStudentCount', () => {
    it('should return student count', async () => {
      mockGet.mockResolvedValue({ data: { count: 35 } });
      const res = await fetchClassStudentCount('t1', 'c1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/classes/c1/count');
      expect(res).toBe(35);
    });
  });

  // ============================================================================
  // GRADE ENTRY DETAIL
  // ============================================================================

  describe('fetchAssessmentDetail', () => {
    it('should get assessment detail', async () => {
      mockGet.mockResolvedValue({ data: { id: 'a1', max_marks: 100 } });
      const res = await fetchAssessmentDetail('a1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/assessments/a1');
      expect(res.max_marks).toBe(100);
    });
  });

  describe('fetchGradeRoster', () => {
    it('should get grade roster', async () => {
      mockGet.mockResolvedValue({
        data: { students: [], hasMore: false, nextCursor: null },
      });
      const res = await fetchGradeRoster('t1', 'a1', 'c1', 's1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/assessments/a1/roster', {
        params: { limit: 100 },
      });
      expect(res).toEqual({ students: [] });
    });

    it('drains every roster page so student 101 and its grade are retained', async () => {
      const firstPage = Array.from({ length: 100 }, (_, index) => ({
        id: `e${index + 1}`,
        student_id: `s${index + 1}`,
        name: `Student ${index + 1}`,
      }));
      mockGet
        .mockResolvedValueOnce({
          data: {
            students: firstPage,
            hasMore: true,
            nextCursor: 's100',
          },
        })
        .mockResolvedValueOnce({
          data: {
            students: [
              {
                id: 'e101',
                student_id: 's101',
                name: 'Student 101',
                marks: 88,
                grade: 'A',
              },
            ],
            hasMore: false,
            nextCursor: null,
          },
        });

      const result = await fetchGradeRoster('t1', 'a1', 'c1', 'subj1');

      expect(mockGet).toHaveBeenNthCalledWith(1, '/teacher/assessments/a1/roster', {
        params: { limit: 100 },
      });
      expect(mockGet).toHaveBeenNthCalledWith(2, '/teacher/assessments/a1/roster', {
        params: { limit: 100, after: 's100' },
      });
      expect(result.students).toHaveLength(101);
      expect(result.students[100]).toMatchObject({
        student_id: 's101',
        marks: 88,
        grade: 'A',
      });
    });
  });

  describe('saveGrades', () => {
    it('should post grades', async () => {
      const grades = [{ student_id: 's1', marks: 85 }];
      mockPost.mockResolvedValue({ data: { success: true } });
      const res = await saveGrades('t1', 'a1', 'c1', 's1', 'tm1', 'u1', 100, grades);
      expect(mockPost).toHaveBeenCalledWith('/teacher/assessments/a1/grades', { grades });
      expect(res.success).toBe(true);
    });

    it('chunks 101 rows and preserves the boolean success contract', async () => {
      const grades = Array.from({ length: 101 }, (_, index) => ({
        student_id: `s${index + 1}`,
        marks: 85,
      }));
      mockPost
        .mockResolvedValueOnce({ data: { success: true } })
        .mockResolvedValueOnce({ data: { success: true } });

      const result = await saveGrades(
        't1',
        'a1',
        'c1',
        's1',
        'tm1',
        'u1',
        100,
        grades
      );

      expect(mockPost).toHaveBeenNthCalledWith(
        1,
        '/teacher/assessments/a1/grades',
        { grades: grades.slice(0, 100) }
      );
      expect(mockPost).toHaveBeenNthCalledWith(
        2,
        '/teacher/assessments/a1/grades',
        { grades: grades.slice(100) }
      );
      expect(result).toEqual({ success: true });
    });

    it('fails fast and reports a committed prefix when a later chunk is rejected', async () => {
      const grades = Array.from({ length: 201 }, (_, index) => ({
        student_id: `s${index + 1}`,
        marks: 85,
      }));
      mockPost
        .mockResolvedValueOnce({ data: { success: true } })
        .mockResolvedValueOnce({ data: { success: false } });

      await expect(
        saveGrades('t1', 'a1', 'c1', 's1', 'tm1', 'u1', 100, grades)
      ).rejects.toMatchObject({
        name: 'GradeWriteBatchError',
        committedRows: 100,
        totalRows: 201,
      });
      // The third chunk is never attempted after the second response fails.
      expect(mockPost).toHaveBeenCalledTimes(2);
    });
  });

  // ============================================================================
  // TEACHER MESSAGES EXTENDED
  // ============================================================================

  describe('fetchClassParents', () => {
    it('should get parents for class', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'p1' }] });
      const res = await fetchClassParents('s1', 'c1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/classes/c1/parents');
      expect(res).toEqual([{ id: 'p1' }]);
    });
  });

  describe('fetchAllParents', () => {
    it('should get all parents', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'p1' }] });
      const res = await fetchAllParents('s1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/parents');
      expect(res).toEqual([{ id: 'p1' }]);
    });
  });

  describe('fetchNotificationHistory', () => {
    it('should get notification history', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'n1' }] });
      const res = await fetchNotificationHistory('sender1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/notifications/sent', {
        params: { senderId: 'sender1' },
      });
      expect(res).toEqual([{ id: 'n1' }]);
    });
  });

  // ============================================================================
  // CATs
  // ============================================================================

  describe('fetchCATs', () => {
    it('should get CATs', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'cat1' }] });
      const res = await fetchCATs('t1', 'c1', 'tm1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/cats', {
        params: { classId: 'c1', termId: 'tm1' },
      });
      expect(res).toEqual([{ id: 'cat1' }]);
    });

    it('omits classId/termId params when unfiltered (no "all" sentinel)', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchCATs('t1', undefined, undefined);
      expect(mockGet).toHaveBeenCalledWith('/teacher/cats', { params: {} });
    });

    it('includes only the provided filter when one is set', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchCATs('t1', 'c1', undefined);
      expect(mockGet).toHaveBeenCalledWith('/teacher/cats', {
        params: { classId: 'c1' },
      });
    });
  });

  // ============================================================================
  // PARENT PROFILE LOOKUPS
  // ============================================================================

  describe('fetchParentProfilesByIds', () => {
    it('should get parent profiles', async () => {
      mockPost.mockResolvedValue({ data: [{ id: 'p1' }] });
      const res = await fetchParentProfilesByIds(['p1', 'p2']);
      expect(mockPost).toHaveBeenCalledWith('/teacher/parents/by-ids', { ids: ['p1', 'p2'] });
      expect(res).toEqual([{ id: 'p1' }]);
    });

    it('should return empty for empty input', async () => {
      const res = await fetchParentProfilesByIds([]);
      expect(res).toEqual([]);
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  // ============================================================================
  // DASHBOARD WIDGETS
  // ============================================================================

  describe('fetchClassPerformanceData', () => {
    it('should get class performance', async () => {
      mockGet.mockResolvedValue({ data: [{ name: 'Class 1', students: 30, average: 72, trend: 'up' }] });
      const res = await fetchClassPerformanceData();
      expect(mockGet).toHaveBeenCalledWith('/teacher/widgets/class-performance');
      expect(res[0].trend).toBe('up');
    });
  });

  describe('fetchGradingTasks', () => {
    it('should get grading tasks', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'gt1' }] });
      const res = await fetchGradingTasks();
      expect(mockGet).toHaveBeenCalledWith('/teacher/widgets/grading-tasks');
      expect(res).toEqual([{ id: 'gt1' }]);
    });
  });

  describe('fetchUpcomingClassesToday', () => {
    it('should get upcoming classes', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'uc1' }] });
      const res = await fetchUpcomingClassesToday();
      expect(mockGet).toHaveBeenCalledWith('/teacher/widgets/upcoming-classes');
      expect(res).toEqual([{ id: 'uc1' }]);
    });
  });

  // ============================================================================
  // EXAM TIMETABLE CRUD
  // ============================================================================

  describe('fetchExamSlots', () => {
    it('should get exam slots by term and normalize @db.Time ISO to HH:mm', async () => {
      mockGet.mockResolvedValue({
        data: [{ id: 'es1', start_time: '1970-01-01T09:00:00.000Z', end_time: '1970-01-01T11:30:00.000Z' }],
      });
      const res = await fetchExamSlots('t1');
      expect(mockGet).toHaveBeenCalledWith('/exams/timetable/slots', {
        params: { term_id: 't1' },
      });
      expect(res).toEqual([{ id: 'es1', start_time: '09:00', end_time: '11:30' }]);
    });

    it('should pass through values already in HH:mm form', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'es2', start_time: '08:00', end_time: '10:00' }] });
      const res = await fetchExamSlots('t1');
      expect(res).toEqual([{ id: 'es2', start_time: '08:00', end_time: '10:00' }]);
    });

    it('propagates a failed read instead of reporting an empty timetable (INV-TRUTH-001)', async () => {
      const failure = new Error('database unavailable');
      mockGet.mockRejectedValue(failure);
      await expect(fetchExamSlots('t1')).rejects.toBe(failure);
    });
  });

  describe('saveExamSlot', () => {
    const slot = {
      course_id: 'co1', exam_date: '2026-05-01', start_time: '09:00',
      end_time: '12:00', venue: 'Hall A', invigilator_id: 'inv1', term_id: 't1',
    };

    it('should create new slot', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await saveExamSlot(slot);
      expect(mockPost).toHaveBeenCalledWith('/exams/timetable/slots', slot);
    });

    it('should update existing slot', async () => {
      mockPatch.mockResolvedValue({ data: undefined });
      await saveExamSlot(slot, 'es1');
      expect(mockPatch).toHaveBeenCalledWith('/exams/timetable/slots/es1', slot);
    });

    it('should normalize empty optional UUID/venue to undefined (avoids @IsUUID 400)', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await saveExamSlot({ ...slot, invigilator_id: '', venue: '' });
      expect(mockPost).toHaveBeenCalledWith('/exams/timetable/slots', {
        ...slot,
        invigilator_id: undefined,
        venue: undefined,
      });
    });
  });

  describe('deleteExamSlotById', () => {
    it('should delete exam slot', async () => {
      mockDelete.mockResolvedValue({ data: undefined });
      await deleteExamSlotById('es1');
      expect(mockDelete).toHaveBeenCalledWith('/exams/timetable/slots/es1');
    });
  });
});
