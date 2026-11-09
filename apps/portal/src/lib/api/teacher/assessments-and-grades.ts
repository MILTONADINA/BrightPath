/**
 * Teacher API — Assessments And Grades
 */

import { backendApi } from '../backendApi';
import { writeGradeRowsInChunks } from '../grades/grade-write-chunks';
export { fetchGradeRoster } from './grade-roster-pagination';
export type { GradeRosterData } from './grade-roster-pagination';

// ============================================================================
// GRADE ENTRY
// ============================================================================

export interface TeacherCourseWithClasses {
  course_id: string;
  course_name: string;
  classes: { id: string; name: string }[];
}

export interface TermItem {
  id: string;
  name: string;
  is_current?: boolean;
}

export interface TermAssessment {
  id: string;
  term_id: string;
  name: string;
  type: string;
}

export async function fetchTeacherCourses(_tenantId: string): Promise<TeacherCourseWithClasses[]> {
  const { data } = await backendApi.get<TeacherCourseWithClasses[]>('/teacher/courses');
  return data;
}

export async function fetchTerms(_tenantId: string): Promise<TermItem[]> {
  const { data } = await backendApi.get<{ data: TermItem[] }>('/academic/terms');
  return data.data;
}

export async function fetchTermAssessments(_tenantId: string): Promise<TermAssessment[]> {
  const { data } = await backendApi.get<TermAssessment[]>('/teacher/term-assessments');
  return data;
}

export async function fetchGradeStatus(
  _tenantId: string,
  _classId: string,
  _subjectId: string
): Promise<{ graded: number; total: number }> {
  const { data } = await backendApi.get<{ graded: number; total: number }>('/teacher/grade-status');
  return data;
}

export async function fetchClassStudentCount(_tenantId: string, _classId: string): Promise<number> {
  const { data } = await backendApi.get<{ count: number }>(`/teacher/classes/${_classId}/count`);
  return data.count;
}

// ============================================================================
// GRADE ENTRY DETAIL
// ============================================================================

export interface AssessmentDetail {
  id: string;
  title: string;
  max_marks: number;
  type: string;
  class_id: string;
  subject_id: string;
}

export interface SaveGradeEntry {
  student_id: string;
  marks: number;
  grade?: string;
}

export async function fetchAssessmentDetail(assessmentId: string): Promise<AssessmentDetail> {
  const { data } = await backendApi.get<AssessmentDetail>(`/teacher/assessments/${assessmentId}`);
  return data;
}

export async function saveGrades(
  _tenantId: string,
  assessmentId: string,
  _classId: string,
  _subjectId: string,
  _termId: string,
  _enteredBy: string,
  _maxMarks: number,
  grades: SaveGradeEntry[]
): Promise<{ success: boolean }> {
  const responses = await writeGradeRowsInChunks(
    grades,
    async (chunk) => {
      const { data } = await backendApi.post<{ success: boolean }>(
        `/teacher/assessments/${assessmentId}/grades`,
        { grades: chunk }
      );
      return data;
    },
    (response, chunk) => {
      if (!response.success) throw new Error('The grade chunk was not saved');
      return chunk.length;
    }
  );
  return { success: responses.every(({ success }) => success) };
}

// ============================================================================
// TEACHER MESSAGES EXTENDED
// ============================================================================

export interface ParentProfile {
  id: string;
  user_id: string;
  full_name: string;
  email?: string;
  phone?: string;
}

export interface NotificationHistoryItem {
  id: string;
  recipient_id: string;
  recipient_name?: string;
  subject: string;
  sent_at: string;
  status: 'sent' | 'delivered' | 'failed';
}

export async function fetchClassParents(_schoolId: string, classId: string): Promise<ParentProfile[]> {
  const { data } = await backendApi.get<ParentProfile[]>(`/teacher/classes/${classId}/parents`);
  return data;
}

export async function fetchAllParents(_schoolId: string): Promise<ParentProfile[]> {
  const { data } = await backendApi.get<ParentProfile[]>('/teacher/parents');
  return data;
}

export async function fetchNotificationHistory(senderId: string): Promise<NotificationHistoryItem[]> {
  const { data } = await backendApi.get<NotificationHistoryItem[]>('/teacher/notifications/sent', {
    params: { senderId },
  });
  return data;
}

// ============================================================================
// CATs (Continuous Assessment Tests)
// ============================================================================

export interface CAT {
  id: string;
  name: string;
  class_id: string;
  term_id: string;
  subject_id?: string;
  max_marks: number;
  date?: string;
}

export async function fetchCATs(_tenantId: string, classId?: string, termId?: string): Promise<CAT[]> {
  // Omit unfiltered keys so the backend never receives a literal "all" into a @db.Uuid column.
  const params: Record<string, string> = {};
  if (classId) params.classId = classId;
  if (termId) params.termId = termId;
  const { data } = await backendApi.get<CAT[]>('/teacher/cats', { params });
  return data;
}

// ============================================================================
// PARENT PROFILE LOOKUPS
// ============================================================================

export async function fetchParentProfilesByIds(parentIds: string[]): Promise<ParentProfile[]> {
  if (!parentIds.length) return [];
  const { data } = await backendApi.post<ParentProfile[]>('/teacher/parents/by-ids', { ids: parentIds });
  return data;
}

// ============================================================================
// TEACHER DASHBOARD WIDGETS
// ============================================================================

export interface ClassPerformanceItem {
  name: string;
  students: number;
  average: number;
  trend: 'up' | 'down';
}

export async function fetchClassPerformanceData(): Promise<ClassPerformanceItem[]> {
  const { data } = await backendApi.get<ClassPerformanceItem[]>(
    '/teacher/widgets/class-performance'
  );
  return data;
}

export interface GradingTask {
  id: string;
  assessment: string;
  class: string;
  subject: string;
  submitted: number;
  total: number;
  pending: number;
  deadline: string;
}

export async function fetchGradingTasks(): Promise<GradingTask[]> {
  const { data } = await backendApi.get<GradingTask[]>(
    '/teacher/widgets/grading-tasks'
  );
  return data;
}

export interface UpcomingClass {
  id: string;
  start_time: string;
  end_time: string;
  day_of_week: string;
  room: string;
  subject: { name: string };
  class: { name: string };
}

export async function fetchUpcomingClassesToday(): Promise<UpcomingClass[]> {
  const { data } = await backendApi.get<UpcomingClass[]>(
    '/teacher/widgets/upcoming-classes'
  );
  return data;
}

// ============================================================================
// EXAM TIMETABLE CRUD
// ============================================================================

export interface ExamSlot {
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

// @db.Time cols serialize as ISO ("1970-01-01T09:00:00.000Z"); slice to HH:mm for <input type="time"> + ExamSlotsTable ":"-split display.
const toHhMm = (v?: string | null): string => (v ? (v.includes('T') ? v.slice(11, 16) : v.slice(0, 5)) : '');
export async function fetchExamSlots(termId: string): Promise<ExamSlot[]> {
  // A database/API failure is not an empty exam timetable; keep the rejection
  // observable to the routed page (INV-TRUTH-001).
  const { data } = await backendApi.get<ExamSlot[] | { data: ExamSlot[] }>('/exams/timetable/slots', {
    params: { term_id: termId },
  });
  const slots = Array.isArray(data) ? data : (data?.data ?? []);
  return slots.map((s) => ({ ...s, start_time: toHhMm(s.start_time), end_time: toHhMm(s.end_time) }));
}

export async function saveExamSlot(
  slot: {
    course_id: string;
    exam_date: string;
    start_time: string;
    end_time: string;
    venue?: string;
    invigilator_id?: string;
    term_id: string;
  },
  existingId?: string
): Promise<void> {
  // @IsOptional only skips undefined/null; an empty string still hits @IsUUID and
  // 400s. The form sends "" when invigilator/venue are blank — normalize to undefined.
  const payload = { ...slot, venue: slot.venue || undefined, invigilator_id: slot.invigilator_id || undefined };
  const url = existingId ? `/exams/timetable/slots/${existingId}` : '/exams/timetable/slots';
  await (existingId ? backendApi.patch(url, payload) : backendApi.post(url, payload));
}

export async function deleteExamSlotById(slotId: string): Promise<void> {
  await backendApi.delete(`/exams/timetable/slots/${slotId}`);
}
