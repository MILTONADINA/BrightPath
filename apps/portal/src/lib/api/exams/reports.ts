/**
 * Exam Reports, Assessments Manager & Practice Tests API
 */

import { backendApi } from '../backendApi';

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

export interface GeneratedPdfReport {
    blob: Blob;
    filename: string;
}

interface PdfReportApiResponse {
    pdf?: unknown;
    contentType?: unknown;
    filename?: unknown;
    message?: unknown;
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
): Promise<GeneratedPdfReport> {
    const response = await backendApi.post('/exams/reports/pdf', {
        term_id: termId,
        class_id: classId || null,
        course_id: courseId || null,
    });

    const report = (response.data ?? {}) as PdfReportApiResponse;
    if (
        typeof report.pdf !== 'string'
        || typeof report.contentType !== 'string'
        || typeof report.filename !== 'string'
    ) {
        throw new Error(
            typeof report.message === 'string'
                ? report.message
                : 'The server returned an invalid PDF report',
        );
    }

    const binary = atob(report.pdf);
    const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
    return {
        blob: new Blob([bytes], { type: report.contentType }),
        filename: report.filename,
    };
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
    /** CreateAssessmentDto.term_id is @IsOptional (nullable column). */
    term_id?: string;
    // Optional FK linkage — the teacher Create flow supplies these so the new
    // assessment is tied to a subject + class section. Both map to NULLABLE
    // @IsOptional @IsUUID DTO fields (subject_id / class_section_id), so they
    // are only sent when present (forbidNonWhitelisted strips nothing).
    subject_id?: string;
    class_section_id?: string;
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
): Promise<{ id?: string }> {
    // R60-05: the backend DTO field is `total_marks` (mapped to the
    // assessments.max_marks column) — sending `max_marks` was non-whitelisted
    // and `is_published` is not on the DTO, so every Create 400'd.
    // subject_id / class_section_id are @IsOptional @IsUUID on the DTO — only
    // send them when present so an empty string never trips the UUID validator.
    const body: Record<string, unknown> = {
        name: data.name,
        type: data.type,
        total_marks: data.max_marks,
        weight: data.weight || null,
        due_date: data.due_date || null,
        term_id: data.term_id || null,
    };
    if (data.subject_id) body.subject_id = data.subject_id;
    if (data.class_section_id) body.class_section_id = data.class_section_id;

    const response = await backendApi.post('/assessments', body);
    return (response.data ?? {}) as { id?: string };
}

/**
 * Update assessment
 */
export async function updateAssessment(
    _tenantId: string,
    assessmentId: string,
    data: AssessmentFormData
): Promise<void> {
    // R60-05: the backend DTO field is `total_marks` (PartialType of the create
    // DTO), not `max_marks` — sending `max_marks` was non-whitelisted -> 400.
    await backendApi.patch(`/assessments/${assessmentId}`, {
        name: data.name,
        type: data.type,
        total_marks: data.max_marks,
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
