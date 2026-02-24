/**
 * Exam Scheduling & Management API
 * 
 * Handle exam sessions, timetabling, seating arrangements, and invigilation
 */

import { backendApi } from './backendApi';

// ============= INTERFACES =============

export interface ExamSession {
    id: string;
    tenant_id: string;
    organization_id: string;
    academic_year_id: string;
    term_id?: string;
    name: string;
    exam_type: 'mid_term' | 'end_term' | 'mock' | 'final' | 'placement' | 'national';
    start_date: string;
    end_date: string;
    status: 'draft' | 'published' | 'ongoing' | 'completed' | 'canceled';
    instructions?: string;
    created_by: string;
    created_at: string;
    updated_at: string;
}

export interface ExamTimetableEntry {
    id: string;
    tenant_id: string;
    exam_session_id: string;
    subject_id: string;
    grade_level_id?: string;
    exam_date: string;
    start_time: string;
    end_time: string;
    duration_minutes: number;
    venue?: string;
    max_candidates?: number;
    created_at: string;
    updated_at: string;
}

export interface ExamSeating {
    id: string;
    tenant_id: string;
    exam_timetable_entry_id: string;
    student_id: string;
    room: string;
    seat_number: string;
    row_number?: number;
    column_number?: number;
    special_requirements?: string;
    created_at: string;
}

export interface InvigilatorAssignment {
    id: string;
    tenant_id: string;
    exam_timetable_entry_id: string;
    staff_id: string;
    room: string;
    role: 'chief_invigilator' | 'invigilator' | 'relief';
    notes?: string;
    created_at: string;
}

// ============= EXAM SESSIONS =============

export async function createExamSession(input: {
    organization_id: string;
    academic_year_id: string;
    term_id?: string;
    name: string;
    exam_type: ExamSession['exam_type'];
    start_date: string;
    end_date: string;
    instructions?: string;
    created_by: string;
}) {
    const response = await backendApi.post('/exams/sessions', input);
    return response.data as ExamSession;
}

export async function updateExamSession(id: string, input: Partial<ExamSession>) {
    const response = await backendApi.patch(`/exams/sessions/${id}`, input);
    return response.data;
}

export async function publishExamSession(id: string) {
    return updateExamSession(id, { status: 'published' });
}

export async function fetchExamSessions(organizationId?: string, academicYearId?: string) {
    const response = await backendApi.get('/exams/sessions', {
        params: { organization_id: organizationId, academic_year_id: academicYearId }
    });
    return response.data;
}

// ============= EXAM TIMETABLE =============

export async function createExamTimetableEntry(input: {
    exam_session_id: string;
    subject_id: string;
    grade_level_id?: string;
    exam_date: string;
    start_time: string;
    end_time: string;
    duration_minutes: number;
    venue?: string;
    max_candidates?: number;
}) {
    const response = await backendApi.post('/exams/timetable', input);
    return response.data as ExamTimetableEntry;
}

export async function fetchExamTimetable(examSessionId: string) {
    const response = await backendApi.get(`/exams/sessions/${examSessionId}/timetable`);
    return response.data;
}

// ============= EXAM SEATING =============

export async function generateExamSeating(input: {
    exam_timetable_entry_id: string;
    student_ids: string[];
    rooms: Array<{ name: string; capacity: number; rows: number; columns: number }>;
}) {
    // Logic moved to backend - just call the API
    const response = await backendApi.post('/exams/seating/generate', input);
    return response.data as ExamSeating[];
}

export async function fetchExamSeating(examTimetableEntryId: string) {
    const response = await backendApi.get(`/exams/timetable/${examTimetableEntryId}/seating`);
    return response.data;
}

export async function getStudentExamSeating(studentId: string, examSessionId: string) {
    const response = await backendApi.get(`/exams/student/${studentId}/seating`, {
        params: { exam_session_id: examSessionId }
    });
    return response.data;
}

// ============= INVIGILATOR ASSIGNMENTS =============

export async function assignInvigilator(input: {
    exam_timetable_entry_id: string;
    staff_id: string;
    room: string;
    role?: InvigilatorAssignment['role'];
    notes?: string;
}) {
    const response = await backendApi.post('/exams/invigilators', input);
    return response.data as InvigilatorAssignment;
}

export async function fetchInvigilatorAssignments(examTimetableEntryId: string) {
    const response = await backendApi.get(`/exams/timetable/${examTimetableEntryId}/invigilators`);
    return response.data;
}

export async function getStaffInvigilationSchedule(staffId: string, examSessionId: string) {
    const response = await backendApi.get(`/exams/staff/${staffId}/schedule`, {
        params: { exam_session_id: examSessionId }
    });
    return response.data;
}

// ============= HELPER FUNCTIONS =============

export async function getExamStatistics(examSessionId: string) {
    const response = await backendApi.get(`/exams/sessions/${examSessionId}/statistics`);
    return response.data;
}

// ============= GRADE COMPLETENESS =============

export interface AssessmentCompletion {
    assessment_id: string;
    assessment_name: string;
    assessment_type: string;
    class_section_id: string;
    class_name: string;
    subject_id: string;
    subject_name: string;
    total_students: number;
    graded_students: number;
    completion_rate: number;
    is_complete: boolean;
}

export interface MissingGrade {
    student_id: string;
    student_name: string;
    admission_number: string;
}

export interface CompletenessTerm {
    id: string;
    name: string;
    is_current: boolean;
}

export interface CompletenessClass {
    id: string;
    name: string;
}

export interface CompletenessSubject {
    id: string;
    name: string;
}

/**
 * Fetch terms for completeness filter
 */
export async function fetchTermsForCompleteness(_tenantId: string): Promise<CompletenessTerm[]> {
    const response = await backendApi.get<CompletenessTerm[]>('/exams/completeness/terms');
    return response.data || [];
}

/**
 * Fetch classes for completeness filter
 */
export async function fetchClassesForCompleteness(_tenantId: string): Promise<CompletenessClass[]> {
    const response = await backendApi.get<CompletenessClass[]>('/exams/completeness/classes');
    return response.data || [];
}

/**
 * Fetch subjects for completeness filter
 */
export async function fetchSubjectsForCompleteness(_tenantId: string): Promise<CompletenessSubject[]> {
    const response = await backendApi.get<CompletenessSubject[]>('/exams/completeness/subjects');
    return response.data || [];
}

/**
 * Fetch grade completeness data for a term
 */
export async function fetchGradeCompletenessData(
    _tenantId: string,
    termId: string
): Promise<AssessmentCompletion[]> {
    const response = await backendApi.get('/exams/completeness/data', {
        params: { term_id: termId }
    });
    return response.data || [];
}

/**
 * Fetch missing grades for an assessment
 */
export async function fetchMissingGrades(
    _tenantId: string,
    assessmentId: string,
    subjectId: string,
    classSectionId: string
): Promise<MissingGrade[]> {
    const response = await backendApi.get('/exams/completeness/missing', {
        params: {
            assessment_id: assessmentId,
            subject_id: subjectId,
            class_section_id: classSectionId
        }
    });
    return response.data || [];
}

// ============================================================================
// EXAM TIMETABLE PAGE
// ============================================================================

export interface CurrentTerm {
    id: string;
    name: string;
}

export interface CourseOption {
    id: string;
    code: string;
    name: string;
}

export interface ExamSlotData {
    id: string;
    course_id: string;
    exam_date: string;
    start_time: string;
    end_time: string;
    venue: string | null;
    invigilator_id: string | null;
    term_id: string;
    tenant_id: string;
    created_at: string;
    courses?: { code: string; name: string };
    terms?: { name: string };
    profiles?: { full_name: string };
}

export interface ExamSlotInput {
    course_id: string;
    exam_date: string;
    start_time: string;
    end_time: string;
    venue: string;
    invigilator_id: string;
    term_id: string;
}

/**
 * Fetch current term for exams
 */
export async function fetchCurrentTermForExams(_tenantId: string): Promise<CurrentTerm | null> {
    const response = await backendApi.get('/exams/completeness/terms');
    const terms = response.data || [];
    return terms.find((t: { is_current: boolean }) => t.is_current) || terms[0] || null;
}

/**
 * Fetch courses for exam timetable
 */
export async function fetchCoursesForExams(_tenantId: string): Promise<CourseOption[]> {
    const response = await backendApi.get('/exams/completeness/subjects');
    return (response.data || []).map((s: { id: string; name: string }) => ({
        id: s.id,
        code: s.name.substring(0, 4).toUpperCase(),
        name: s.name
    }));
}

/**
 * Fetch exam timetable slots
 * Note: This function references a legacy table that may not exist in the current schema.
 * Consider using fetchExamTimetable with an exam session ID instead.
 */
export async function fetchExamTimetableSlots(
  _tenantId: string,
  _termId: string
): Promise<ExamSlotData[]> {
  // Legacy function - use fetchExamTimetable with exam session ID instead
  return [];
}

/**
 * Save exam slot (create or update)
 * Note: This function references a legacy table. Use createExamTimetableEntry instead.
 */
export async function saveExamSlot(
  _tenantId: string,
  _termId: string,
  _slot: ExamSlotInput,
  _existingId?: string
): Promise<void> {
  throw new Error(
    'saveExamSlot is deprecated. Use createExamTimetableEntry for exam_timetable_entries.'
  );
}

/**
 * Delete exam slot
 * Note: This function references a legacy table.
 */
export async function deleteExamSlot(_tenantId: string, _examId: string): Promise<void> {
  throw new Error(
    'deleteExamSlot is deprecated. Exam timetable entries should be managed via exam sessions.'
  );
}

// ============================================================================
// EXAM REPORTS PAGE
// ============================================================================

export interface TermForReports {
    id: string;
    name: string;
    is_current: boolean;
}

export interface ClassSection {
    id: string;
    name: string;
}

export interface CourseForReports {
    id: string;
    code: string;
    name: string;
}

export interface ExamReportStats {
    totalStudents: number;
    averageScore: number;
    highestScore: number;
    lowestScore: number;
    passRate: number;
    passed: number;
    failed: number;
}

/**
 * Fetch terms for exam reports
 */
export async function fetchTermsForExamReports(_tenantId: string): Promise<TermForReports[]> {
    const response = await backendApi.get('/exams/completeness/terms');
    return response.data || [];
}

/**
 * Fetch class sections
 */
export async function fetchClassSections(_tenantId: string): Promise<ClassSection[]> {
    const response = await backendApi.get('/exams/completeness/class-sections');
    return response.data || [];
}

/**
 * Fetch courses for reports
 */
export async function fetchCoursesForReports(_tenantId: string): Promise<CourseForReports[]> {
    const response = await backendApi.get('/exams/completeness/subjects');
    return response.data || [];
}

/**
 * Fetch exam report statistics
 */
export async function fetchExamReportStats(
    _tenantId: string,
    termId: string,
    classId?: string,
    subjectId?: string
): Promise<ExamReportStats | null> {
    const response = await backendApi.get('/exams/reports/stats', {
        params: {
            term_id: termId,
            class_id: classId,
            subject_id: subjectId
        }
    });
    return response.data;
}

/**
 * Generate PDF report
 */
export async function generatePdfReport(
    termId: string,
    classId?: string,
    courseId?: string
): Promise<{ url?: string; reportData?: unknown }> {
    const response = await backendApi.post('/exams/reports/pdf', {
        term_id: termId,
        class_id: classId || null,
        course_id: courseId || null,
    });

    return response.data || {};
}

// ============================================================================
// ASSESSMENTS MANAGER PAGE
// ============================================================================

export interface AssessmentForManager {
    id: string;
    name: string;
    type: string;
    max_marks: number;
    weight: number | null;
    due_date: string | null;
    is_published: boolean;
    term_id: string | null;
    terms?: { name: string } | null;
}

export interface AssessmentFormData {
    name: string;
    type: string;
    max_marks: number;
    weight: number;
    due_date: string;
    term_id: string;
}

/**
 * Fetch assessments for manager with filters
 */
export async function fetchAssessmentsForManager(
    _tenantId: string,
    filterTermId?: string,
    filterType?: string
): Promise<AssessmentForManager[]> {
    const params: Record<string, string> = {};
    if (filterTermId && filterTermId !== 'all') {
        params.termId = filterTermId;
    }
    if (filterType && filterType !== 'all') {
        params.type = filterType;
    }
    
    const response = await backendApi.get('/assessments', { params });
    return (response.data || []) as AssessmentForManager[];
}

/**
 * Create assessment
 */
export async function createAssessment(
    _tenantId: string,
    data: AssessmentFormData
): Promise<void> {
    await backendApi.post('/assessments', {
        name: data.name,
        type: data.type,
        max_marks: data.max_marks,
        weight: data.weight || null,
        due_date: data.due_date || null,
        term_id: data.term_id || null,
        is_published: false,
    });
}

/**
 * Update assessment
 */
export async function updateAssessment(
    _tenantId: string,
    assessmentId: string,
    data: AssessmentFormData
): Promise<void> {
    await backendApi.patch(`/assessments/${assessmentId}`, {
        name: data.name,
        type: data.type,
        max_marks: data.max_marks,
        weight: data.weight || null,
        due_date: data.due_date || null,
        term_id: data.term_id || null,
    });
}

/**
 * Delete assessment
 */
export async function deleteAssessment(
    _tenantId: string,
    assessmentId: string
): Promise<void> {
    await backendApi.delete(`/assessments/${assessmentId}`);
}

/**
 * Bulk publish assessments
 */
export async function bulkPublishAssessments(
    _tenantId: string,
    assessmentIds: string[]
): Promise<void> {
    // Use status update endpoint for each assessment
    await Promise.all(
        assessmentIds.map(id => 
            backendApi.patch(`/assessments/${id}/status`, { status: 'published' })
        )
    );
}

// ============================================================================
// Practice Tests
// ============================================================================

export interface PracticeQuestion {
  id: string;
  question: string;
  options: string[];
  correct_answer: number;
}

export interface PracticeTest {
  id: string;
  topic: string;
  subject: string;
  difficulty_level: string;
  practice_questions: PracticeQuestion[];
}

export async function fetchPracticeTests(
  examType: string,
  subject?: string
): Promise<PracticeTest[]> {
  const { data } = await backendApi.get<PracticeTest[]>(`/exams/practice-tests`, {
    params: { examType, subject: subject !== 'all' ? subject : undefined },
  });
  return data;
}

export async function submitPracticeTestResult(params: {
  examType: string;
  studentId: string;
  moduleId: string;
  score: number;
  timeSpentMinutes: number;
}): Promise<void> {
  await backendApi.post('/exams/practice-tests/results', params);
}

