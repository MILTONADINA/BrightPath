/**
 * Tests for lib/api/exams.ts
 *
 * Mocks backendApi, tests each exported function.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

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
  createExamSession,
  updateExamSession,
  publishExamSession,
  fetchExamSessions,
  createExamTimetableEntry,
  fetchExamTimetable,
  generateExamSeating,
  fetchExamSeating,
  getStudentExamSeating,
  assignInvigilator,
  fetchInvigilatorAssignments,
  getStaffInvigilationSchedule,
  getExamStatistics,
  fetchTermsForCompleteness,
  fetchClassesForCompleteness,
  fetchSubjectsForCompleteness,
  fetchGradeCompletenessData,
  fetchMissingGrades,
  fetchCurrentTermForExams,
  fetchCoursesForExams,
  fetchExamTimetableSlots,
  saveExamSlot,
  deleteExamSlot,
  fetchTermsForExamReports,
  fetchClassSections,
  fetchCoursesForReports,
  fetchExamReportStats,
  generatePdfReport,
  fetchAssessmentsForManager,
  createAssessment,
  updateAssessment,
  deleteAssessment,
  bulkPublishAssessments,
  fetchPracticeTests,
  submitPracticeTestResult,
} from '@/lib/api/exams';

describe('exams API', () => {
  beforeEach(() => vi.clearAllMocks());

  // ---- Exam Sessions ----
  describe('exam sessions', () => {
    // R9-27-sib: createExamSession must send ONLY the fields CreateExamSessionDto
    // whitelists. organization_id, exam_type and created_by are NOT on the DTO,
    // so under the backend's global forbidNonWhitelisted ValidationPipe sending
    // them 400s the whole request. Assert they are stripped before the POST.
    it('createExamSession posts only DTO-whitelisted fields', async () => {
      mockPost.mockResolvedValue({ data: { id: 'es1', name: 'Mid-Term' } });
      const result = await createExamSession({
        organization_id: 'org1', academic_year_id: 'ay1', name: 'Mid-Term',
        exam_type: 'mid_term', start_date: '2026-06-01', end_date: '2026-06-10', created_by: 'u1',
      });
      expect(result.id).toBe('es1');
      expect(mockPost).toHaveBeenCalledWith('/exams/sessions', {
        name: 'Mid-Term',
        academic_year_id: 'ay1',
        term_id: undefined,
        start_date: '2026-06-01',
        end_date: '2026-06-10',
        status: undefined,
      });
      const sentBody = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(sentBody).not.toHaveProperty('organization_id');
      expect(sentBody).not.toHaveProperty('exam_type');
      expect(sentBody).not.toHaveProperty('created_by');
      expect(sentBody).not.toHaveProperty('instructions');
    });

    it('updateExamSession patches session', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'es1' } });
      await updateExamSession('es1', { status: 'ongoing' });
      expect(mockPatch).toHaveBeenCalledWith('/exams/sessions/es1', { status: 'ongoing' });
    });

    it('publishExamSession sets status to published', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'es1' } });
      await publishExamSession('es1');
      expect(mockPatch).toHaveBeenCalledWith('/exams/sessions/es1', { status: 'published' });
    });

    it('fetchExamSessions gets sessions with params', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'es1' }] });
      const result = await fetchExamSessions('ay1');
      expect(result).toHaveLength(1);
      expect(mockGet).toHaveBeenCalledWith('/exams/sessions', {
        params: { academic_year_id: 'ay1' },
      });
    });
  });

  // ---- Timetable ----
  describe('exam timetable', () => {
    it('createExamTimetableEntry posts entry', async () => {
      mockPost.mockResolvedValue({ data: { id: 'tt1', exam_session_id: 'es1' } });
      const result = await createExamTimetableEntry({
        exam_session_id: 'es1', subject_id: 'subj1', exam_date: '2026-06-02',
        start_time: '08:00', end_time: '10:00', duration_minutes: 120,
      });
      expect(result.id).toBe('tt1');
    });

    // R9-27-sib (sibling sweep): grade_level_id and max_candidates are NOT on
    // CreateExamTimetableEntryDto, so they must be stripped before POST or
    // forbidNonWhitelisted 400s the request whenever they are present.
    it('createExamTimetableEntry drops fields the DTO does not whitelist', async () => {
      mockPost.mockResolvedValue({ data: { id: 'tt2' } });
      await createExamTimetableEntry({
        exam_session_id: 'es1', subject_id: 'subj1', grade_level_id: 'gl1',
        exam_date: '2026-06-02', start_time: '08:00', end_time: '10:00',
        duration_minutes: 120, venue: 'Hall A', max_candidates: 40,
      });
      expect(mockPost).toHaveBeenCalledWith('/exams/timetable', {
        exam_session_id: 'es1',
        subject_id: 'subj1',
        exam_date: '2026-06-02',
        start_time: '08:00',
        end_time: '10:00',
        duration_minutes: 120,
        venue: 'Hall A',
      });
      const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(body).not.toHaveProperty('grade_level_id');
      expect(body).not.toHaveProperty('max_candidates');
    });

    it('fetchExamTimetable gets timetable for session', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'tt1' }] });
      const result = await fetchExamTimetable('es1');
      expect(result).toHaveLength(1);
      expect(mockGet).toHaveBeenCalledWith('/exams/sessions/es1/timetable');
    });
  });

  // ---- Seating ----
  describe('exam seating', () => {
    it('generateExamSeating posts seating config', async () => {
      mockPost.mockResolvedValue({ data: [{ id: 'seat1', student_id: 's1', room: 'A', seat_number: '1' }] });
      const result = await generateExamSeating({
        exam_timetable_entry_id: 'tt1',
        student_ids: ['s1', 's2'],
        rooms: [{ name: 'A', capacity: 30, rows: 5, columns: 6 }],
      });
      expect(result).toHaveLength(1);
    });

    it('fetchExamSeating gets seating for timetable entry', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'seat1' }] });
      const result = await fetchExamSeating('tt1');
      expect(result).toHaveLength(1);
    });

    it('getStudentExamSeating gets student seating', async () => {
      mockGet.mockResolvedValue({ data: { room: 'A', seat_number: '5' } });
      const result = await getStudentExamSeating('s1', 'es1');
      expect(result.room).toBe('A');
    });
  });

  // ---- Invigilators ----
  describe('invigilator assignments', () => {
    it('assignInvigilator posts assignment', async () => {
      mockPost.mockResolvedValue({ data: { id: 'ia1', staff_id: 'staff1', room: 'A' } });
      const result = await assignInvigilator({
        exam_timetable_entry_id: 'tt1', staff_id: 'staff1', room: 'A', role: 'invigilator',
      });
      expect(result.id).toBe('ia1');
    });

    it('fetchInvigilatorAssignments gets assignments', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'ia1' }] });
      const result = await fetchInvigilatorAssignments('tt1');
      expect(result).toHaveLength(1);
    });

    it('getStaffInvigilationSchedule gets schedule', async () => {
      mockGet.mockResolvedValue({ data: [{ exam_date: '2026-06-02' }] });
      const result = await getStaffInvigilationSchedule('staff1', 'es1');
      expect(result).toHaveLength(1);
    });
  });

  // ---- Statistics ----
  it('getExamStatistics gets stats', async () => {
    mockGet.mockResolvedValue({ data: { totalStudents: 100, averageScore: 72 } });
    const result = await getExamStatistics('es1');
    expect(result.totalStudents).toBe(100);
  });

  // ---- Completeness ----
  describe('grade completeness', () => {
    it('fetchTermsForCompleteness returns terms', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 't1', name: 'Term 1', is_current: true }] });
      const result = await fetchTermsForCompleteness('t1');
      expect(result).toHaveLength(1);
    });

    it('fetchClassesForCompleteness returns classes', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'c1', name: 'Form 1' }] });
      const result = await fetchClassesForCompleteness('t1');
      expect(result).toHaveLength(1);
    });

    it('fetchSubjectsForCompleteness returns subjects', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 's1', name: 'Math' }] });
      const result = await fetchSubjectsForCompleteness('t1');
      expect(result).toHaveLength(1);
    });

    it('fetchGradeCompletenessData returns data', async () => {
      mockGet.mockResolvedValue({ data: [{ assessment_id: 'a1', completion_rate: 85 }] });
      const result = await fetchGradeCompletenessData('t1', 'term1');
      expect(result[0].completion_rate).toBe(85);
    });

    it('fetchMissingGrades returns missing grades', async () => {
      mockGet.mockResolvedValue({ data: [{ student_id: 's1', student_name: 'Alice' }] });
      const result = await fetchMissingGrades('t1', 'a1', 'subj1', 'cs1');
      expect(result).toHaveLength(1);
    });

    it('returns empty array when API returns null data', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await fetchTermsForCompleteness('t1');
      expect(result).toEqual([]);
    });
  });

  // ---- Exam Timetable Page ----
  describe('exam timetable page', () => {
    it('fetchCurrentTermForExams returns current term', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 't1', is_current: true }, { id: 't2', is_current: false }] });
      const result = await fetchCurrentTermForExams('t1');
      expect(result!.id).toBe('t1');
    });

    it('fetchCurrentTermForExams returns first term if no current', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 't2', is_current: false }] });
      const result = await fetchCurrentTermForExams('t1');
      expect(result!.id).toBe('t2');
    });

    it('fetchCurrentTermForExams returns null when empty', async () => {
      mockGet.mockResolvedValue({ data: [] });
      const result = await fetchCurrentTermForExams('t1');
      expect(result).toBeNull();
    });

    it('REGRESSION: fetches COURSES, not subjects', async () => {
      // The picked id is submitted as exam_timetable_slots.course_id, which has
      // a live FK to courses(id). Feeding it a subjects.id made every exam
      // timetable save fail with "Course not found for this tenant".
      mockGet.mockResolvedValue({
        data: { data: [{ id: 'c1', course_code: 'MATH101', course_name: 'Mathematics' }] },
      });
      const result = await fetchCoursesForExams('t1');
      expect(mockGet).toHaveBeenCalledWith('/academic/courses', { params: { limit: 100 } });
      expect(result[0].id).toBe('c1');
      expect(result[0].code).toBe('MATH101');
      expect(result[0].name).toBe('Mathematics');
    });

    it('falls back to a derived code when a course has no course_code', async () => {
      mockGet.mockResolvedValue({
        data: { data: [{ id: 'c2', course_code: null, course_name: 'Mathematics' }] },
      });
      const result = await fetchCoursesForExams('t1');
      expect(result[0].code).toBe('MATH');
    });

    it('fetchExamTimetableSlots returns empty (legacy)', async () => {
      const result = await fetchExamTimetableSlots('t1', 'term1');
      expect(result).toEqual([]);
    });

    it('saveExamSlot throws deprecation error', async () => {
      await expect(saveExamSlot('t1', 'term1', {} as never)).rejects.toThrow('deprecated');
    });

    it('deleteExamSlot throws deprecation error', async () => {
      await expect(deleteExamSlot('t1', 'e1')).rejects.toThrow('deprecated');
    });
  });

  // ---- Exam Reports ----
  describe('exam reports', () => {
    it('fetchTermsForExamReports returns terms', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 't1' }] });
      const result = await fetchTermsForExamReports('t1');
      expect(result).toHaveLength(1);
    });

    it('fetchClassSections returns sections', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'cs1', name: 'Form 1A' }] });
      const result = await fetchClassSections('t1');
      expect(result).toHaveLength(1);
    });

    it('fetchCoursesForReports returns courses', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 's1', name: 'English' }] });
      const result = await fetchCoursesForReports('t1');
      expect(result).toHaveLength(1);
    });

    it('fetchExamReportStats returns stats', async () => {
      mockGet.mockResolvedValue({
        data: { totalStudents: 50, averageScore: 65, passRate: 80, highestScore: 95, lowestScore: 30, passed: 40, failed: 10 },
      });
      const result = await fetchExamReportStats('t1', 'term1', 'cs1', 's1');
      expect(result!.passRate).toBe(80);
    });

    it('generatePdfReport converts the server PDF payload into a named Blob', async () => {
      mockPost.mockResolvedValue({
        data: {
          pdf: 'JVBERi0xLjQK',
          contentType: 'application/pdf',
          filename: 'exam-report-Term-1.pdf',
        },
      });
      const result = await generatePdfReport('term1', 'cs1', 's1');
      expect(result.filename).toBe('exam-report-Term-1.pdf');
      expect(result.blob).toBeInstanceOf(Blob);
      expect(result.blob.type).toBe('application/pdf');
      expect(result.blob.size).toBe(9);
    });
  });

  // ---- Assessments Manager ----
  describe('assessments manager', () => {
    it('fetchAssessmentsForManager with filters', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'a1', name: 'Quiz 1' }] });
      const result = await fetchAssessmentsForManager('t1', 'term1', 'quiz');
      expect(result).toHaveLength(1);
      expect(mockGet).toHaveBeenCalledWith('/assessments', { params: { termId: 'term1', type: 'quiz' } });
    });

    it('fetchAssessmentsForManager without filters', async () => {
      mockGet.mockResolvedValue({ data: [] });
      const result = await fetchAssessmentsForManager('t1');
      expect(result).toEqual([]);
      expect(mockGet).toHaveBeenCalledWith('/assessments', { params: {} });
    });

    it('fetchAssessmentsForManager ignores "all" filters', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchAssessmentsForManager('t1', 'all', 'all');
      expect(mockGet).toHaveBeenCalledWith('/assessments', { params: {} });
    });

    it('createAssessment posts assessment', async () => {
      mockPost.mockResolvedValue({});
      await createAssessment('t1', { name: 'Quiz 1', type: 'quiz', max_marks: 50, weight: 10, due_date: '2026-06-01', term_id: 'term1' });
      expect(mockPost).toHaveBeenCalledWith('/assessments', expect.objectContaining({ name: 'Quiz 1', total_marks: 50 }));
    });

    it('createAssessment maps subject_id + class_section_id when present', async () => {
      mockPost.mockResolvedValue({ data: { id: 'a1' } });
      const result = await createAssessment('t1', {
        name: 'Homework 1', type: 'assignment', max_marks: 20, weight: 5,
        due_date: '2026-06-02', term_id: 'term1',
        subject_id: 'subj1', class_section_id: 'cs1',
      });
      const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(body.subject_id).toBe('subj1');
      expect(body.class_section_id).toBe('cs1');
      expect(result.id).toBe('a1');
    });

    it('createAssessment omits FK fields when absent (forbidNonWhitelisted-safe)', async () => {
      mockPost.mockResolvedValue({});
      await createAssessment('t1', { name: 'Quiz 2', type: 'quiz', max_marks: 50, weight: 10, due_date: '2026-06-01', term_id: 'term1' });
      const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(body).not.toHaveProperty('subject_id');
      expect(body).not.toHaveProperty('class_section_id');
    });

    it('updateAssessment patches assessment', async () => {
      mockPatch.mockResolvedValue({});
      await updateAssessment('t1', 'a1', { name: 'Updated', type: 'exam', max_marks: 100, weight: 40, due_date: '2026-07-01', term_id: 'term1' });
      expect(mockPatch).toHaveBeenCalledWith('/assessments/a1', expect.objectContaining({ name: 'Updated' }));
    });

    it('deleteAssessment deletes assessment', async () => {
      mockDelete.mockResolvedValue({});
      await deleteAssessment('t1', 'a1');
      expect(mockDelete).toHaveBeenCalledWith('/assessments/a1');
    });

    it('bulkPublishAssessments publishes multiple', async () => {
      mockPatch.mockResolvedValue({});
      await bulkPublishAssessments('t1', ['a1', 'a2']);
      expect(mockPatch).toHaveBeenCalledTimes(2);
      expect(mockPatch).toHaveBeenCalledWith('/assessments/a1/status', { status: 'published' });
      expect(mockPatch).toHaveBeenCalledWith('/assessments/a2/status', { status: 'published' });
    });
  });

  // ---- Practice Tests ----
  describe('practice tests', () => {
    it('fetchPracticeTests fetches with params', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'pt1', topic: 'Algebra' }] });
      const result = await fetchPracticeTests('national', 'math');
      expect(result).toHaveLength(1);
      expect(mockGet).toHaveBeenCalledWith('/exams/practice-tests', {
        params: { examType: 'national', subject: 'math' },
      });
    });

    it('fetchPracticeTests omits subject=all', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchPracticeTests('mock', 'all');
      expect(mockGet).toHaveBeenCalledWith('/exams/practice-tests', {
        params: { examType: 'mock', subject: undefined },
      });
    });

    it('submitPracticeTestResult posts result', async () => {
      mockPost.mockResolvedValue({});
      await submitPracticeTestResult({
        examType: 'national', studentId: 's1', moduleId: 'pt1', score: 85, timeSpentMinutes: 45,
      });
      expect(mockPost).toHaveBeenCalledWith('/exams/practice-tests/results', expect.objectContaining({ score: 85 }));
    });
  });
});
