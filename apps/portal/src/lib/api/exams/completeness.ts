/**
 * Exam Grade Completeness & Timetable Page API
 */

import { backendApi } from '../backendApi';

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
 * Fetch courses for the exam timetable's Course picker.
 *
 * This used to call `/exams/completeness/subjects`, which returns rows from
 * `subjects`. The picked id is submitted as `course_id`, and
 * exam_timetable_slots.course_id has a live foreign key to `courses`
 * (`course_id uuid REFERENCES public.courses(id) ON DELETE CASCADE`), so every
 * save was rejected — the backend 404s with "Course not found for this tenant",
 * and before that validation existed the insert failed on the FK. The exam
 * timetable could not be saved at all.
 *
 * `/academic/courses` is the tenant-scoped courses list. It did NOT originally
 * admit EXAM_OFFICER — an earlier version of this comment claimed it "admits the
 * same roles", which was simply wrong and would have left exam officers, the
 * role this screen exists for, staring at an empty dropdown. EXAM_OFFICER was
 * added to that route (read-only) rather than reverting this repoint, because
 * the FK genuinely points at `courses`. The completeness filters that really do
 * want subjects still call the subjects route directly.
 */
export async function fetchCoursesForExams(_tenantId: string): Promise<CourseOption[]> {
    const response = await backendApi.get<{ data: { id: string; course_code?: string | null; course_name?: string | null; name?: string | null }[] }>('/academic/courses', { params: { limit: 100 } });
    return (response.data?.data || []).map(
        (c: { id: string; course_code?: string | null; course_name?: string | null; name?: string | null }) => {
            const name = c.course_name ?? c.name ?? '';
            return {
                id: c.id,
                code: c.course_code ?? name.substring(0, 4).toUpperCase(),
                name,
            };
        },
    );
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
