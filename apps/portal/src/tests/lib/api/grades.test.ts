/**
 * Tests for grades.ts API service layer
 *
 * Mocks backendApi and tests each exported function.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  enterGrade,
  bulkEnterGrades,
  updateGrade,
  upsertGrade,
  bulkUpsertGrades,
  verifyGrade,
  deleteGrade,
  fetchStudentGrades,
  fetchClassGrades,
  fetchAssessmentGrades,
  getGradeStatistics,
  createAssessment,
  fetchAssessments,
  fetchAssessmentById,
  updateAssessment,
  updateAssessmentStatus,
  deleteAssessment,
  getAssessmentStatistics,
  generateReportCard,
  setupGradingSystems,
  bulkUpdateGrades,
  fetchStudentAcademicPerformance,
  fetchStudentGPARecords,
  fetchAssessmentDetailWithStats,
  fetchAssessmentGradeStats,
  fetchStudentEnrollments,
  createCourseEnrollment,
  updateEnrollmentGrade,
  fetchStudentGPA,
  calculateStudentGPA,
  fetchTranscriptRequests,
  createTranscriptRequest,
  updateTranscriptStatus,
  fetchProgramRequirements,
  fetchStudentStats,
  verifyAssessmentAsHOD,
  verifyAssessmentAsExamOfficer,
  releaseGrades,
  rejectAssessment,
  fetchMeanScores,
  computeMeanScoresRPC,
  fetchAssessmentCoverage,
  createGradeScaleSnapshot,
  fetchGradeScaleSnapshot,
  importGrades,
  fetchAssessmentWithRelations,
  fetchAssessmentGradeScores,
  fetchAssessmentsWithRelations,
  fetchAssessmentWorkflowStats,
  saveGradeScaleSettings,
  updateAssessmentWorkflow,
  fetchStudentByProfileId,
  fetchStudentGradeResults,
  rejectAssessmentWithNotification,
  gradeToPoints,
} from '@/lib/api/grades';
import * as gradesApi from '@/lib/api/grades';
import { AxiosError, AxiosHeaders } from 'axios';

/** Build an axios error recognised by `axios.isAxiosError` with the given status. */
function makeAxiosError(status: number): AxiosError {
  return new AxiosError(
    'request failed',
    String(status),
    undefined,
    undefined,
    {
      status,
      statusText: '',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: {},
    },
  );
}
const make404 = () => makeAxiosError(404);
const make500 = () => makeAxiosError(500);

describe('grades API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================
  // GRADE ENTRY & MANAGEMENT
  // ============================

  describe('enterGrade', () => {
    it('should POST to /grades/upsert', async () => {
      const input = {
        student_id: 's1',
        subject_id: 'sub1',
        assessment_id: 'a1',
        class_id: 'c1',
        term_id: 't1',
        marks_obtained: 80,
        max_marks: 100,
      };
      const grade = { id: 'g1', ...input };
      mockPost.mockResolvedValue({ data: grade });

      const result = await enterGrade(input);
      expect(mockPost).toHaveBeenCalledWith('/grades/upsert', input);
      expect(result).toEqual(grade);
    });
  });

  describe('bulkEnterGrades', () => {
    it('should POST array to /grades/bulk-upsert', async () => {
      const grades = [
        {
          student_id: 's1',
          subject_id: 'sub1',
          assessment_id: 'a1',
          class_id: 'c1',
          term_id: 't1',
          marks_obtained: 80,
          max_marks: 100,
        },
      ];
      mockPost.mockResolvedValue({ data: grades });

      const result = await bulkEnterGrades(grades);
      expect(mockPost).toHaveBeenCalledWith('/grades/bulk-upsert', grades);
      expect(result).toEqual(grades);
    });

    it('chunks 101 rows and concatenates the saved grade arrays in order', async () => {
      const grades = Array.from({ length: 101 }, (_, index) => ({
        student_id: `s${index + 1}`,
        subject_id: 'sub1',
        assessment_id: 'a1',
        class_id: 'c1',
        term_id: 't1',
        marks_obtained: 80,
        max_marks: 100,
      }));
      mockPost.mockImplementation(async (_path, chunk: typeof grades) => ({
        data: chunk.map((grade) => ({ id: `g-${grade.student_id}`, ...grade })),
      }));

      const result = await bulkEnterGrades(grades);

      expect(mockPost).toHaveBeenNthCalledWith(
        1,
        '/grades/bulk-upsert',
        grades.slice(0, 100),
      );
      expect(mockPost).toHaveBeenNthCalledWith(
        2,
        '/grades/bulk-upsert',
        grades.slice(100),
      );
      expect(result).toHaveLength(101);
      expect(result[100]).toMatchObject({ id: 'g-s101', student_id: 's101' });
    });
  });

  describe('updateGrade', () => {
    it('should PATCH to /grades/:id', async () => {
      const updated = { id: 'g1', marks_obtained: 90 };
      mockPatch.mockResolvedValue({ data: updated });

      const result = await updateGrade('g1', { marks_obtained: 90 });
      expect(mockPatch).toHaveBeenCalledWith('/grades/g1', {
        marks_obtained: 90,
      });
      expect(result).toEqual(updated);
    });
  });

  describe('upsertGrade', () => {
    it('should POST to /grades/upsert with tenant_id', async () => {
      const input = {
        student_id: 's1',
        subject_id: 'sub1',
        assessment_id: 'a1',
        class_id: 'c1',
        term_id: 't1',
        marks_obtained: 80,
        max_marks: 100,
        tenant_id: 'ten1',
      };
      mockPost.mockResolvedValue({ data: { id: 'g1' } });

      await upsertGrade(input);
      expect(mockPost).toHaveBeenCalledWith('/grades/upsert', input);
    });
  });

  describe('bulkUpsertGrades', () => {
    it('should POST to /grades/bulk-upsert with tenant_id', async () => {
      const grades = [
        {
          student_id: 's1',
          subject_id: 'sub1',
          assessment_id: 'a1',
          class_id: 'c1',
          term_id: 't1',
          marks_obtained: 80,
          max_marks: 100,
          tenant_id: 'ten1',
        },
      ];
      mockPost.mockResolvedValue({ data: grades });

      await bulkUpsertGrades(grades);
      expect(mockPost).toHaveBeenCalledWith('/grades/bulk-upsert', grades);
    });

    it('never sends more than 100 tenant-bound rows in one request', async () => {
      const grades = Array.from({ length: 101 }, (_, index) => ({
        student_id: `s${index + 1}`,
        subject_id: 'sub1',
        assessment_id: 'a1',
        class_id: 'c1',
        term_id: 't1',
        marks_obtained: 80,
        max_marks: 100,
        tenant_id: 'ten1',
      }));
      mockPost.mockImplementation(async (_path, chunk: typeof grades) => ({
        data: chunk.map((grade) => ({ id: `g-${grade.student_id}`, ...grade })),
      }));

      const result = await bulkUpsertGrades(grades);

      expect(mockPost).toHaveBeenCalledTimes(2);
      expect(mockPost.mock.calls[0][1]).toHaveLength(100);
      expect(mockPost.mock.calls[1][1]).toEqual([grades[100]]);
      expect(result.map(({ id }) => id)).toEqual(
        grades.map(({ student_id }) => `g-${student_id}`),
      );
    });
  });

  describe('verifyGrade', () => {
    it('should POST to /grades/:id/publish', async () => {
      mockPost.mockResolvedValue({ data: { id: 'g1', verified_by: 'u1' } });

      const result = await verifyGrade('g1');
      expect(mockPost).toHaveBeenCalledWith('/grades/g1/publish');
      expect(result.verified_by).toBe('u1');
    });
  });

  describe('deleteGrade', () => {
    it('should DELETE /grades/:id', async () => {
      mockDelete.mockResolvedValue({});

      await deleteGrade('g1');
      expect(mockDelete).toHaveBeenCalledWith('/grades/g1');
    });
  });

  // ============================
  // DATA FETCHING
  // ============================

  describe('fetchStudentGrades', () => {
    it('should GET with params and flatten subject data', async () => {
      const raw = [
        {
          id: 'g1',
          subject_id: 'sub1',
          subjects: {
            id: 'sub1',
            name: 'Math',
            code: 'MTH',
            category: 'Science',
          },
          marks_obtained: 80,
          max_marks: 100,
        },
      ];
      mockGet.mockResolvedValue({ data: raw });

      const result = await fetchStudentGrades('s1', 't1');
      expect(mockGet).toHaveBeenCalledWith('/grades/student/s1', {
        params: { termId: 't1', limit: 100 },
      });
      expect(result[0].name).toBe('Math');
      expect(result[0].code).toBe('MTH');
      expect(result[0].category).toBe('Science');
    });

    it('should handle missing subjects with fallback', async () => {
      const raw = [
        { id: 'g1', subject_id: 'sub1', marks_obtained: 80, max_marks: 100 },
      ];
      mockGet.mockResolvedValue({ data: raw });

      const result = await fetchStudentGrades('s1', 't1');
      expect(result[0].subjects).toEqual({ id: 'sub1', name: 'Unknown' });
      expect(result[0].name).toBeUndefined();
    });
  });

  describe('fetchClassGrades', () => {
    it('should GET /grades with classId, subjectId, assessmentId params', async () => {
      mockGet.mockResolvedValue({ data: [] });

      await fetchClassGrades('c1', 'sub1', 'a1');
      expect(mockGet).toHaveBeenCalledWith('/grades', {
        params: {
          classId: 'c1',
          subjectId: 'sub1',
          assessmentId: 'a1',
          page: 1,
          limit: 100,
        },
      });
    });

    it('should unwrap a paginated { data, meta } envelope to the inner array', async () => {
      // Backend GET /grades paginates; backendApi unwraps only the outer
      // {success,data}, so response.data is the inner { data, meta } page.
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 'g1' }, { id: 'g2' }],
          meta: { total: 2, page: 1, limit: 25, hasMore: false },
        },
      });

      const result = await fetchClassGrades('c1', 'sub1', 'a1');
      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('g1');
    });

    it('should still return a plain array unchanged (back-compat)', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'g1' }] });

      const result = await fetchClassGrades('c1', 'sub1', 'a1');
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('g1');
    });

    it('walks every authoritative page before returning the class grade roster', async () => {
      const first = Array.from({ length: 100 }, (_, index) => ({
        id: `g-${index}`,
      }));
      mockGet
        .mockResolvedValueOnce({
          data: {
            data: first,
            meta: { total: 101, page: 1, limit: 100, hasMore: true },
          },
        })
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'g-tail' }],
            meta: { total: 101, page: 2, limit: 100, hasMore: false },
          },
        });

      const result = await fetchClassGrades('c1', 'sub1', 'a1');

      expect(result).toHaveLength(101);
      expect(result[result.length - 1]?.id).toBe('g-tail');
      expect(mockGet).toHaveBeenNthCalledWith(2, '/grades', {
        params: {
          classId: 'c1',
          subjectId: 'sub1',
          assessmentId: 'a1',
          page: 2,
          limit: 100,
        },
      });
    });
  });

  describe('fetchAssessmentGrades', () => {
    it('should GET /assessments/:id/grades', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'g1' }] });

      const result = await fetchAssessmentGrades('a1');
      expect(mockGet).toHaveBeenCalledWith('/assessments/a1/grades');
      expect(result).toHaveLength(1);
    });
  });

  describe('getGradeStatistics', () => {
    it('should GET /grades/statistics with params', async () => {
      const stats = { count: 30, average: 75, passRate: 90 };
      mockGet.mockResolvedValue({ data: stats });

      const result = await getGradeStatistics('c1', 'sub1', 'a1');
      expect(mockGet).toHaveBeenCalledWith('/grades/statistics', {
        params: { classId: 'c1', subjectId: 'sub1', assessmentId: 'a1' },
      });
      expect(result).toEqual(stats);
    });
  });

  // ============================
  // ASSESSMENTS
  // ============================

  describe('createAssessment', () => {
    it('should POST to /assessments', async () => {
      const input = {
        name: 'Midterm',
        type: 'exam' as const,
        weight: 30,
        max_marks: 100,
        status: 'draft' as const,
      };
      mockPost.mockResolvedValue({ data: { id: 'a1', ...input } });

      const result = await createAssessment(input);
      expect(mockPost).toHaveBeenCalledWith('/assessments', input);
      expect(result.id).toBe('a1');
    });
  });

  describe('fetchAssessments', () => {
    it('should GET /assessments with optional termId', async () => {
      mockGet.mockResolvedValue({ data: [] });

      await fetchAssessments('t1');
      expect(mockGet).toHaveBeenCalledWith('/assessments', {
        params: { termId: 't1', limit: 100 },
      });
    });

    it('should GET /assessments without termId', async () => {
      mockGet.mockResolvedValue({ data: [] });

      await fetchAssessments();
      expect(mockGet).toHaveBeenCalledWith('/assessments', {
        params: { limit: 100 },
      });
    });

    it('follows the authoritative cursor so assessment 101 is retained', async () => {
      const first = Array.from({ length: 100 }, (_, index) => ({
        id: `a${index}`,
      }));
      mockGet
        .mockResolvedValueOnce({
          data: { data: first, meta: { hasMore: true, nextCursor: 'a99' } },
        })
        .mockResolvedValueOnce({
          data: { data: [{ id: 'a100' }], meta: { hasMore: false } },
        });

      const result = await fetchAssessments();

      expect(result).toHaveLength(101);
      expect(result[result.length - 1]).toMatchObject({ id: 'a100' });
      expect(mockGet).toHaveBeenNthCalledWith(2, '/assessments', {
        params: { limit: 100, after: 'a99' },
      });
    });
  });

  describe('fetchAssessmentById', () => {
    it('should GET /assessments/:id', async () => {
      mockGet.mockResolvedValue({ data: { id: 'a1', name: 'Test' } });

      const result = await fetchAssessmentById('a1');
      expect(mockGet).toHaveBeenCalledWith('/assessments/a1');
      expect(result.name).toBe('Test');
    });
  });

  describe('updateAssessment', () => {
    it('should PATCH /assessments/:id', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'a1', name: 'Updated' } });

      const result = await updateAssessment('a1', { name: 'Updated' });
      expect(mockPatch).toHaveBeenCalledWith('/assessments/a1', {
        name: 'Updated',
      });
      expect(result.name).toBe('Updated');
    });
  });

  describe('updateAssessmentStatus', () => {
    it('should PATCH /assessments/:id/status', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'a1', status: 'published' } });

      const result = await updateAssessmentStatus('a1', 'published');
      expect(mockPatch).toHaveBeenCalledWith('/assessments/a1/status', {
        status: 'published',
      });
      expect(result.status).toBe('published');
    });
  });

  describe('deleteAssessment', () => {
    it('should DELETE /assessments/:id', async () => {
      mockDelete.mockResolvedValue({});

      await deleteAssessment('a1');
      expect(mockDelete).toHaveBeenCalledWith('/assessments/a1');
    });
  });

  describe('getAssessmentStatistics', () => {
    it('should GET /assessments/:id/statistics', async () => {
      const stats = { count: 10, average: 85, passRate: 95 };
      mockGet.mockResolvedValue({ data: stats });

      const result = await getAssessmentStatistics('a1');
      expect(mockGet).toHaveBeenCalledWith('/assessments/a1/statistics');
      expect(result).toEqual(stats);
    });
  });

  // ============================
  // REPORTS
  // ============================

  describe('generateReportCard', () => {
    it('should GET /report-cards/student/:id with blob responseType', async () => {
      const blob = new Blob(['pdf-content']);
      mockGet.mockResolvedValue({ data: blob });

      const result = await generateReportCard('s1', 't1');
      expect(mockGet).toHaveBeenCalledWith('/report-cards/student/s1', {
        params: { termId: 't1' },
        responseType: 'blob',
      });
      expect(result).toBe(blob);
    });
  });

  // ============================
  // GRADING SYSTEMS
  // ============================

  describe('setupGradingSystems', () => {
    it('should POST to /grades/grading-systems', async () => {
      const input = {
        grading_systems: [{ system_type: 'percentage' as const }],
      };
      mockPost.mockResolvedValue({ data: { success: true } });

      await setupGradingSystems(input);
      expect(mockPost).toHaveBeenCalledWith('/grades/grading-systems', input);
    });
  });

  // ============================
  // BULK OPERATIONS
  // ============================

  describe('bulkUpdateGrades', () => {
    it('should POST a bare array to /grades/bulk-upsert and derive counts from the returned array', async () => {
      const updates = [
        {
          tenant_id: 'ten1',
          student_id: 's1',
          subject_id: 'sub1',
          assessment_id: 'a1',
          term_id: 't1',
          class_id: 'c1',
          marks_obtained: 90,
          max_marks: 100,
        },
        {
          tenant_id: 'ten1',
          student_id: 's2',
          subject_id: 'sub1',
          assessment_id: 'a1',
          term_id: 't1',
          class_id: 'c1',
          marks_obtained: 80,
          max_marks: 100,
        },
      ];
      // bulk-upsert returns the BARE ARRAY of upserted rows (no { updates } wrapper)
      mockPost.mockResolvedValue({ data: [{ id: 'g1' }, { id: 'g2' }] });

      const result = await bulkUpdateGrades(updates);
      expect(mockPost).toHaveBeenCalledWith('/grades/bulk-upsert', updates);
      expect(result).toEqual({ success: 2, failed: 0 });
    });

    it('chunks 101 rows and aggregates saved and failed counts', async () => {
      const updates = Array.from({ length: 101 }, (_, index) => ({
        tenant_id: 'ten1',
        student_id: `s${index + 1}`,
        subject_id: 'sub1',
        assessment_id: 'a1',
        term_id: 't1',
        class_id: 'c1',
        marks_obtained: 80,
        max_marks: 100,
      }));
      mockPost
        .mockResolvedValueOnce({
          data: updates
            .slice(0, 99)
            .map((update) => ({ id: `g-${update.student_id}` })),
        })
        .mockResolvedValueOnce({ data: [{ id: 'g-s101' }] });

      const result = await bulkUpdateGrades(updates);

      expect(mockPost).toHaveBeenNthCalledWith(
        1,
        '/grades/bulk-upsert',
        updates.slice(0, 100),
      );
      expect(mockPost).toHaveBeenNthCalledWith(
        2,
        '/grades/bulk-upsert',
        updates.slice(100),
      );
      expect(result).toEqual({ success: 100, failed: 1 });
    });

    it('reports committed rows when a later chunk fails', async () => {
      const updates = Array.from({ length: 201 }, (_, index) => ({
        tenant_id: 'ten1',
        student_id: `s${index + 1}`,
        subject_id: 'sub1',
        assessment_id: 'a1',
        term_id: 't1',
        class_id: 'c1',
        marks_obtained: 80,
        max_marks: 100,
      }));
      mockPost
        .mockResolvedValueOnce({ data: updates.slice(0, 97) })
        .mockRejectedValueOnce(new Error('second chunk failed'));

      await expect(bulkUpdateGrades(updates)).rejects.toMatchObject({
        name: 'GradeWriteBatchError',
        committedRows: 97,
        totalRows: 201,
      });
      // The third chunk is never attempted after the second request fails.
      expect(mockPost).toHaveBeenCalledTimes(2);
    });
  });

  // ============================
  // ACADEMIC PERFORMANCE & GPA
  // ============================

  describe('fetchStudentAcademicPerformance', () => {
    it('should GET /grades/students/:id/performance', async () => {
      const perf = {
        average: 85,
        averageGrade: 'A',
        totalSubjects: 8,
        passedSubjects: 8,
      };
      mockGet.mockResolvedValue({ data: perf });

      const result = await fetchStudentAcademicPerformance('s1', 't1', 'ten1');
      expect(mockGet).toHaveBeenCalledWith('/grades/students/s1/performance', {
        params: { termId: 't1' },
      });
      expect(result).toEqual(perf);
    });

    it('should return an empty performance object when the backend responds 404', async () => {
      mockGet.mockRejectedValue(make404());

      const result = await fetchStudentAcademicPerformance('s1', 't1', 'ten1');
      expect(result).toEqual({
        average: 0,
        averageGrade: '-',
        totalSubjects: 0,
        passedSubjects: 0,
      });
    });

    it('should re-throw non-404 errors', async () => {
      mockGet.mockRejectedValue(make500());
      await expect(
        fetchStudentAcademicPerformance('s1', 't1', 'ten1'),
      ).rejects.toBeDefined();
    });
  });

  describe('fetchStudentGPARecords', () => {
    it('should GET the authenticated student GPA route', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'r1', gpa: 3.5 }] });

      const result = await fetchStudentGPARecords();
      expect(mockGet).toHaveBeenCalledWith('/grades/me/gpa');
      expect(result).toHaveLength(1);
    });

    it('should return [] when the backend responds 404', async () => {
      mockGet.mockRejectedValue(make404());

      const result = await fetchStudentGPARecords();
      expect(result).toEqual([]);
    });
  });

  // ============================
  // ASSESSMENT DETAIL & STATS
  // ============================

  describe('fetchAssessmentDetailWithStats', () => {
    it('should GET /grades/assessments/:id/detail', async () => {
      mockGet.mockResolvedValue({ data: { id: 'a1', grade_count: 30 } });

      const result = await fetchAssessmentDetailWithStats('a1');
      expect(mockGet).toHaveBeenCalledWith('/grades/assessments/a1/detail');
      expect(result?.grade_count).toBe(30);
    });
  });

  describe('fetchAssessmentGradeStats', () => {
    it('should GET with default passingMarks', async () => {
      mockGet.mockResolvedValue({
        data: { total_students: 30, pass_rate: 80 },
      });

      await fetchAssessmentGradeStats('a1');
      expect(mockGet).toHaveBeenCalledWith(
        '/grades/assessments/a1/statistics',
        { params: { passingMarks: 0 } },
      );
    });

    it('should GET with custom passingMarks', async () => {
      mockGet.mockResolvedValue({ data: { total_students: 30 } });

      await fetchAssessmentGradeStats('a1', 50);
      expect(mockGet).toHaveBeenCalledWith(
        '/grades/assessments/a1/statistics',
        { params: { passingMarks: 50 } },
      );
    });
  });

  // ============================
  // COURSE ENROLLMENTS
  // ============================

  describe('fetchStudentEnrollments', () => {
    it('should GET /grades/students/:id/enrollments using the studentId in the path (not the tenant id)', async () => {
      mockGet.mockResolvedValue({ data: { data: [{ id: 'e1', status: 'enrolled' }], meta: { total: 1, limit: 100, hasMore: false, nextCursor: null } } });

      const result = await fetchStudentEnrollments('ten1', 's1');
      expect(mockGet).toHaveBeenCalledWith('/grades/students/s1/enrollments', {
        params: undefined,
      });
      expect(result.data[0].status).toBe('enrolled');
    });

    it('should forward an optional termId as a query param', async () => {
      mockGet.mockResolvedValue({ data: { data: [], meta: { total: 0, limit: 100, hasMore: false, nextCursor: null } } });

      await fetchStudentEnrollments('ten1', 's1', 't1');
      expect(mockGet).toHaveBeenCalledWith('/grades/students/s1/enrollments', {
        params: { termId: 't1' },
      });
    });

    it('should forward the keyset cursor as after (INV-TRUTH-022 pages one at a time)', async () => {
      mockGet.mockResolvedValue({ data: { data: [], meta: { total: 0, limit: 100, hasMore: false, nextCursor: null } } });

      await fetchStudentEnrollments('ten1', 's1', 't1', 'cursor-abc');
      expect(mockGet).toHaveBeenCalledWith('/grades/students/s1/enrollments', {
        params: { termId: 't1', after: 'cursor-abc' },
      });
    });

    it('should return an empty page when the backend responds 404', async () => {
      mockGet.mockRejectedValue(make404());

      const result = await fetchStudentEnrollments('ten1', 's1');
      expect(result.data).toEqual([]);
      expect(result.meta.hasMore).toBe(false);
    });
  });

  describe('createCourseEnrollment', () => {
    it('should POST to /grades/students/:id/enrollments', async () => {
      mockPost.mockResolvedValue({ data: { id: 'e1' } });

      await createCourseEnrollment('s1', 'course1', 't1');
      expect(mockPost).toHaveBeenCalledWith('/grades/students/s1/enrollments', {
        courseId: 'course1',
        termId: 't1',
      });
    });
  });

  describe('updateEnrollmentGrade', () => {
    it('should PATCH /grades/enrollments/:id', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'e1', grade: 'A' } });

      const result = await updateEnrollmentGrade('e1', 'A', 4.0);
      expect(mockPatch).toHaveBeenCalledWith('/grades/enrollments/e1', {
        grade: 'A',
        gradePoints: 4.0,
      });
      expect(result.grade).toBe('A');
    });
  });

  // ============================
  // GPA CALCULATIONS
  // ============================

  describe('fetchStudentGPA', () => {
    it('should GET /grades/students/:id/gpa/current using the studentId in the path (not the tenant id)', async () => {
      mockGet.mockResolvedValue({
        data: [{ id: 'g1', gpa_type: 'cumulative', gpa: 3.5 }],
      });

      const result = await fetchStudentGPA('ten1', 's1');
      expect(mockGet).toHaveBeenCalledWith('/grades/students/s1/gpa/current');
      expect(result[0].gpa).toBe(3.5);
    });

    it('should return [] when the backend responds 404', async () => {
      mockGet.mockRejectedValue(make404());

      const result = await fetchStudentGPA('ten1', 's1');
      expect(result).toEqual([]);
    });
  });

  describe('calculateStudentGPA', () => {
    it('should POST to /grades/students/:id/gpa/calculate with a default cumulative gpaType', async () => {
      mockPost.mockResolvedValue({ data: { cumulative_gpa: 3.6 } });

      const result = await calculateStudentGPA('s1', 't1');
      expect(mockPost).toHaveBeenCalledWith(
        '/grades/students/s1/gpa/calculate',
        {
          termId: 't1',
          gpaType: 'cumulative',
        },
      );
      expect(result.cumulative_gpa).toBe(3.6);
    });

    it('should forward an explicit gpaType', async () => {
      mockPost.mockResolvedValue({ data: { cumulative_gpa: 3.6 } });

      await calculateStudentGPA('s1', 't1', 'term');
      expect(mockPost).toHaveBeenCalledWith(
        '/grades/students/s1/gpa/calculate',
        {
          termId: 't1',
          gpaType: 'term',
        },
      );
    });
  });

  // ============================
  // TRANSCRIPTS
  // ============================

  describe('fetchTranscriptRequests', () => {
    it('should GET /grades/transcripts/requests with optional studentId', async () => {
      mockGet.mockResolvedValue({ data: [] });

      await fetchTranscriptRequests('s1');
      expect(mockGet).toHaveBeenCalledWith('/grades/transcripts/requests', {
        params: { studentId: 's1' },
      });
    });

    it('should GET without studentId', async () => {
      mockGet.mockResolvedValue({ data: [] });

      await fetchTranscriptRequests();
      expect(mockGet).toHaveBeenCalledWith('/grades/transcripts/requests', {
        params: undefined,
      });
    });
  });

  describe('createTranscriptRequest', () => {
    it('should POST to /grades/transcripts/requests', async () => {
      mockPost.mockResolvedValue({ data: { id: 'tr1', status: 'pending' } });

      const request = {
        student_id: 's1',
        transcript_type: 'official' as const,
        delivery_method: 'email' as const,
      };
      const result = await createTranscriptRequest(request);
      expect(mockPost).toHaveBeenCalledWith(
        '/grades/transcripts/requests',
        request,
      );
      expect(result.status).toBe('pending');
    });
  });

  describe('updateTranscriptStatus', () => {
    it('should PATCH /grades/transcripts/requests/:id', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'tr1', status: 'ready' } });

      const result = await updateTranscriptStatus('tr1', {
        status: 'ready',
        fee_paid: true,
      });
      expect(mockPatch).toHaveBeenCalledWith(
        '/grades/transcripts/requests/tr1',
        { status: 'ready', fee_paid: true },
      );
      expect(result.status).toBe('ready');
    });
  });

  // ============================
  // PROGRAM REQUIREMENTS
  // ============================

  describe('fetchProgramRequirements', () => {
    it('should GET with optional programId', async () => {
      mockGet.mockResolvedValue({ data: [] });

      await fetchProgramRequirements('p1');
      expect(mockGet).toHaveBeenCalledWith('/grades/programs/requirements', {
        params: { programId: 'p1' },
      });
    });

    it('should GET without programId', async () => {
      mockGet.mockResolvedValue({ data: [] });

      await fetchProgramRequirements();
      expect(mockGet).toHaveBeenCalledWith('/grades/programs/requirements', {
        params: undefined,
      });
    });
  });

  // ============================
  // STUDENT STATS
  // ============================

  describe('fetchStudentStats', () => {
    it('should GET /grades/student/:id/stats (no term filter)', async () => {
      mockGet.mockResolvedValue({ data: { averagePercentage: 82.5 } });

      const result = await fetchStudentStats('s1');
      expect(mockGet).toHaveBeenCalledWith('/grades/student/s1/stats', {
        params: undefined,
      });
      expect(result.averagePercentage).toBe(82.5);
    });

    it('should pass termId through when provided', async () => {
      mockGet.mockResolvedValue({ data: { averagePercentage: 0 } });

      await fetchStudentStats('s1', 'cs1', 't1');
      expect(mockGet).toHaveBeenCalledWith('/grades/student/s1/stats', {
        params: { termId: 't1' },
      });
    });
  });

  // ============================
  // GRADE VERIFICATION
  // ============================

  describe('verifyAssessmentAsHOD', () => {
    it('should POST to /grades/assessments/:id/verify-hod', async () => {
      mockPost.mockResolvedValue({});

      await verifyAssessmentAsHOD('a1', true, 'Looks good');
      expect(mockPost).toHaveBeenCalledWith(
        '/grades/assessments/a1/verify-hod',
        { approved: true, notes: 'Looks good' },
      );
    });
  });

  describe('verifyAssessmentAsExamOfficer', () => {
    it('should POST to /grades/assessments/:id/verify-exam-officer', async () => {
      mockPost.mockResolvedValue({});

      await verifyAssessmentAsExamOfficer('a1', false, 'Needs review');
      expect(mockPost).toHaveBeenCalledWith(
        '/grades/assessments/a1/verify-exam-officer',
        { approved: false, notes: 'Needs review' },
      );
    });
  });

  describe('releaseGrades', () => {
    it('should POST to /grades/assessments/:id/release', async () => {
      mockPost.mockResolvedValue({});

      await releaseGrades('a1');
      expect(mockPost).toHaveBeenCalledWith('/grades/assessments/a1/release');
    });
  });

  describe('rejectAssessment', () => {
    it('should POST to /grades/assessments/:id/reject', async () => {
      mockPost.mockResolvedValue({});

      await rejectAssessment('a1', 'Invalid marks');
      expect(mockPost).toHaveBeenCalledWith('/grades/assessments/a1/reject', {
        reason: 'Invalid marks',
      });
    });
  });

  // ============================
  // MEAN SCORES
  // ============================

  describe('fetchMeanScores', () => {
    it('should GET /grades/mean-scores with params', async () => {
      mockGet.mockResolvedValue({ data: [] });

      await fetchMeanScores('c1', 't1');
      expect(mockGet).toHaveBeenCalledWith('/grades/mean-scores', {
        params: { classId: 'c1', termId: 't1' },
      });
    });
  });

  describe('computeMeanScoresRPC', () => {
    it('should POST to /grades/mean-scores/compute', async () => {
      mockPost.mockResolvedValue({ data: [] });

      await computeMeanScoresRPC('c1', 't1');
      expect(mockPost).toHaveBeenCalledWith('/grades/mean-scores/compute', {
        classId: 'c1',
        termId: 't1',
      });
    });
  });

  describe('fetchAssessmentCoverage', () => {
    it('should GET with optional classId', async () => {
      mockGet.mockResolvedValue({ data: [] });

      await fetchAssessmentCoverage('c1');
      expect(mockGet).toHaveBeenCalledWith('/grades/assessment-coverage', {
        params: { classId: 'c1' },
      });
    });

    it('should GET without classId', async () => {
      mockGet.mockResolvedValue({ data: [] });

      await fetchAssessmentCoverage();
      expect(mockGet).toHaveBeenCalledWith('/grades/assessment-coverage', {
        params: undefined,
      });
    });
  });

  // ============================
  // GRADE SCALE SNAPSHOTS
  // ============================

  describe('createGradeScaleSnapshot', () => {
    it('should POST the scale to /grades/scale-settings (tenant from JWT)', async () => {
      mockPost.mockResolvedValue({ data: { success: true } });

      const scale = [
        {
          grade: 'A',
          min_score: 80,
          max_score: 100,
          points: 4,
          description: 'Excellent',
          is_active: true,
        },
        {
          grade: 'B',
          min_score: 65,
          max_score: 79,
          points: 3,
          description: 'Good',
        },
      ];
      await createGradeScaleSnapshot('term1', scale);
      expect(mockPost).toHaveBeenCalledWith('/grades/scale-settings', {
        settings: [
          {
            grade: 'A',
            min_score: 80,
            max_score: 100,
            points: 4,
            description: 'Excellent',
            is_active: true,
          },
          {
            grade: 'B',
            min_score: 65,
            max_score: 79,
            points: 3,
            description: 'Good',
          },
        ],
      });
    });
  });

  describe('fetchGradeScaleSnapshot', () => {
    it('should GET /grading/scale and map bands', async () => {
      mockGet.mockResolvedValue({
        data: [
          {
            grade: 'A',
            min_score: 80,
            max_score: 100,
            points: 4,
            description: 'Excellent',
            is_active: true,
          },
        ],
      });

      const result = await fetchGradeScaleSnapshot();
      expect(mockGet).toHaveBeenCalledWith('/grading/scale');
      expect(result).toEqual([
        {
          grade: 'A',
          min_score: 80,
          max_score: 100,
          points: 4,
          description: 'Excellent',
          is_active: true,
        },
      ]);
    });

    it('propagates a failed read instead of reporting no configured scale (INV-TRUTH-001)', async () => {
      const failure = new Error('database unavailable');
      mockGet.mockRejectedValue(failure);
      await expect(fetchGradeScaleSnapshot()).rejects.toBe(failure);
    });
  });

  // ============================
  // GRADE IMPORT
  // ============================

  describe('importGrades', () => {
    it('should POST to /grades/assessments/:id/import', async () => {
      const grades = [{ student_id: 's1', score: 85 }];
      mockPost.mockResolvedValue({
        data: { success: true, imported_count: 1, error_count: 0 },
      });

      const result = await importGrades('a1', grades);
      expect(mockPost).toHaveBeenCalledWith('/grades/assessments/a1/import', {
        grades,
      });
      expect(result.imported_count).toBe(1);
    });
  });

  // ============================
  // ASSESSMENT FULL DETAIL
  // ============================

  describe('fetchAssessmentWithRelations', () => {
    it('should GET /grades/assessments/:id/detail', async () => {
      mockGet.mockResolvedValue({ data: { id: 'a1', course: 'Math' } });

      const result = await fetchAssessmentWithRelations('a1');
      expect(mockGet).toHaveBeenCalledWith('/grades/assessments/a1/detail');
      expect(result?.id).toBe('a1');
    });
  });

  describe('fetchAssessmentGradeScores', () => {
    it('should GET /grades/assessments/:id/scores', async () => {
      mockGet.mockResolvedValue({ data: [{ score: 85 }, { score: 90 }] });

      const result = await fetchAssessmentGradeScores('a1');
      expect(result).toHaveLength(2);
    });
  });

  // ============================
  // ASSESSMENTS LIST
  // ============================

  describe('fetchAssessmentsWithRelations', () => {
    it('should GET /grades/assessments/list with optional search', async () => {
      mockGet.mockResolvedValue({ data: [] });

      await fetchAssessmentsWithRelations('math');
      expect(mockGet).toHaveBeenCalledWith('/grades/assessments/list', {
        params: { search: 'math', page: 1, limit: 100 },
      });
    });

    it('should GET without search', async () => {
      mockGet.mockResolvedValue({ data: [] });

      await fetchAssessmentsWithRelations();
      expect(mockGet).toHaveBeenCalledWith('/grades/assessments/list', {
        params: { page: 1, limit: 100 },
      });
    });

    it('loads every paginated assessment page', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: { data: [{ id: 'a1' }], meta: { hasMore: true } },
        })
        .mockResolvedValueOnce({
          data: { data: [{ id: 'a101' }], meta: { hasMore: false } },
        });

      const result = await fetchAssessmentsWithRelations();

      expect(result).toEqual([{ id: 'a1' }, { id: 'a101' }]);
      expect(mockGet).toHaveBeenNthCalledWith(2, '/grades/assessments/list', {
        params: { page: 2, limit: 100 },
      });
    });
  });

  describe('fetchAssessmentWorkflowStats', () => {
    it('should GET /grades/assessments/workflow-stats', async () => {
      mockGet.mockResolvedValue({
        data: { total: 10, completed: 5, pending: 3, inReview: 2 },
      });

      const result = await fetchAssessmentWorkflowStats();
      expect(result.total).toBe(10);
    });
  });

  // FR-019: the grade list reads the published projection; nothing in this
  // module still reads the retired GET /grades/list.
  describe('retired grade list read', () => {
    it('exposes no reader of GET /grades/list', () => {
      expect(Object.keys(gradesApi)).not.toContain('fetchGradesWithRelations');
    });

    // The path, not a name: a new reader of the retired read under any export
    // name is caught by calling every function and looking at what it asked for.
    it('requests GET /grades/list from no exported function, whatever its name', async () => {
      const transport = [mockGet, mockPost, mockPatch, mockDelete];
      for (const mock of transport) mock.mockResolvedValue({ data: [] });

      await Promise.allSettled(
        Object.values(gradesApi).map(async (value) => {
          if (typeof value === 'function') await Reflect.apply(value, undefined, ['x', 'x', 'x']);
        }),
      );

      const paths = transport.flatMap((mock) => mock.mock.calls.map(([path]) => String(path)));
      expect(paths).toContain('/grades/student/x/stats');
      expect(paths.length).toBeGreaterThan(30);
      expect(paths.filter((path) => /grades\/list(?![\w-])/.test(path))).toEqual([]);
    });
  });

  // ============================
  // GRADE SCALE SETTINGS
  // ============================

  describe('saveGradeScaleSettings', () => {
    it('should POST to /grades/scale-settings', async () => {
      const settings = [
        {
          grade: 'A',
          min_score: 80,
          max_score: 100,
          points: 4,
          description: 'Excellent',
        },
      ];
      mockPost.mockResolvedValue({});

      await saveGradeScaleSettings(settings);
      expect(mockPost).toHaveBeenCalledWith('/grades/scale-settings', {
        settings,
      });
    });
  });

  // ============================
  // ASSESSMENT WORKFLOW
  // ============================

  describe('updateAssessmentWorkflow', () => {
    it('should PATCH /grades/assessments/:id/status', async () => {
      mockPatch.mockResolvedValue({});

      // Realigned to the canonical status route (there is no /workflow route);
      // the workflow state is driven through PATCH /grades/assessments/:id/status.
      await updateAssessmentWorkflow('a1', { step: 'review' });
      expect(mockPatch).toHaveBeenCalledWith('/grades/assessments/a1/status', {
        step: 'review',
      });
    });
  });

  // ============================
  // STUDENT LOOKUP
  // ============================

  describe('fetchStudentByProfileId', () => {
    it('should GET the canonical /students/by-profile/:id/id resolver', async () => {
      mockGet.mockResolvedValue({ data: { id: 's1' } });

      const result = await fetchStudentByProfileId('p1');
      expect(mockGet).toHaveBeenCalledWith('/students/by-profile/p1/id');
      expect(result?.id).toBe('s1');
    });

    it('should return null on a 404 (no linked student)', async () => {
      mockGet.mockRejectedValue({ response: { status: 404 } });

      const result = await fetchStudentByProfileId('nonexistent');
      expect(result).toBeNull();
    });

    it('should re-throw non-404 errors instead of masking them', async () => {
      mockGet.mockRejectedValue({ response: { status: 500 } });

      await expect(fetchStudentByProfileId('p1')).rejects.toMatchObject({
        response: { status: 500 },
      });
    });
  });

  // ============================
  // STUDENT GRADE RESULTS
  // ============================

  describe('fetchStudentGradeResults', () => {
    it('should GET the canonical singular /grades/student/:id route', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'r1' }] });

      const result = await fetchStudentGradeResults('s1');
      expect(mockGet).toHaveBeenCalledWith('/grades/student/s1', {
        params: { limit: 100 },
      });
      expect(result).toHaveLength(1);
    });
  });

  // ============================
  // REJECT WITH NOTIFICATION
  // ============================

  describe('rejectAssessmentWithNotification', () => {
    it('should POST to /grades/assessments/:id/reject', async () => {
      mockPost.mockResolvedValue({});

      // Realigned from /reject-notify (no such backend route) to /reject, which
      // performs the rejection with the same { reason } body; the teacher is
      // notified by the rejection workflow itself.
      await rejectAssessmentWithNotification('a1', 'Incorrect entries');
      expect(mockPost).toHaveBeenCalledWith('/grades/assessments/a1/reject', {
        reason: 'Incorrect entries',
      });
    });
  });

  // ============================
  // PURE FUNCTION: gradeToPoints
  // ============================

  describe('gradeToPoints', () => {
    const tenantScale = [
      {
        grade: 'DISTINCTION',
        min_score: 80,
        max_score: 100,
        points: 12,
        description: '',
      },
      {
        grade: 'MERIT',
        min_score: 60,
        max_score: 79,
        points: 8,
        description: '',
      },
      {
        grade: 'RETIRED',
        min_score: 0,
        max_score: 59,
        points: 2,
        description: '',
        is_active: false,
      },
    ];

    it('uses the tenant scale instead of assuming a US 4-point ladder', () => {
      expect(gradeToPoints('distinction', tenantScale)).toBe(12);
      expect(gradeToPoints('MERIT', tenantScale)).toBe(8);
    });

    it('returns null for an unknown or inactive grade', () => {
      expect(gradeToPoints('A', tenantScale)).toBeNull();
      expect(gradeToPoints('RETIRED', tenantScale)).toBeNull();
    });
  });

  it('does not export a private hard-coded grade range ladder', async () => {
    const constants = await import('@/lib/constants/grades');
    expect('GRADE_RANGES' in constants).toBe(false);
  });
});
