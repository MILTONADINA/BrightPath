/**
 * Teacher API Service
 *
 * Handles all teacher-related dashboard operations.
 * All endpoints are authenticated via JWT - user context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface GradeLevelInfo {
  name: string;
}

export interface ClassInfo {
  id: string;
  name: string;
  grade_levels?: GradeLevelInfo;
}

export interface SubjectInfo {
  id: string;
  name: string;
  code?: string;
}

export interface TeacherClass {
  id: string;
  class_id: string;
  subject_id: string;
  classes?: ClassInfo;
  subjects?: SubjectInfo;
  className?: string;
  subjectName?: string;
}

export interface TeacherTimetableEntry {
  id: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  room?: string;
  class_subjects?: {
    subjects?: { name: string };
    classes?: { name: string };
  };
  classes?: { name: string };
  class_sections?: { name: string };
  subjects?: { name: string };
}

export interface TeacherAssignment {
  id: string;
  title: string;
  description?: string;
  due_date?: string;
  status?: string;
  subject_id?: string;
  class_id?: string;
  classes?: { name: string };
  subjects?: { name: string };
}

export interface TeacherMaterial {
  id: string;
  title: string;
  description?: string;
  file_url?: string;
  file_type?: string;
  created_at?: string;
  subjects?: { name: string };
}

export interface TeacherStats {
  classCount: number;
  studentCount: number;
  pendingAssignments: number;
  upcomingClasses: number;
}

export interface LMSStats {
  assignments: number;
  pendingSubmissions: number;
  forumPosts: number;
  materials: number;
}

export interface StudentProfile {
  full_name: string;
}

export interface StudentInfo {
  id: string;
  profiles?: StudentProfile;
  admission_number?: string;
}

export interface ClassEnrollment {
  id: string;
  student_id: string;
  students?: StudentInfo;
}

export interface GradeRecord {
  id: string;
  student_id: string;
  subject_id: string;
  marks_obtained?: number;
  letter_grade?: string;
  term_id?: string;
  percentage?: number;
}

export interface Term {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current?: boolean;
}

export interface StaffProfile {
  id: string;
  tenant_id: string;
  user_id: string;
  staff_number?: string;
  designation?: string;
  department?: string;
}

export interface AssignmentSubmission {
  id: string;
  student_id: string;
  assignment_id: string;
  submitted_at: string;
  status: string;
  score?: number;
  feedback?: string;
}

// ============================================================================
// TEACHER PROFILE & CLASSES
// ============================================================================

/**
 * Fetch the current teacher's staff record.
 * User context is derived from JWT token.
 */
export async function fetchStaffRecord(): Promise<StaffProfile> {
  const { data } = await backendApi.get<StaffProfile>('/teacher/profile');
  return data;
}

/**
 * Fetch teacher's assigned classes (timetable entries).
 */
export async function fetchTeacherClasses(): Promise<TeacherTimetableEntry[]> {
  const { data } = await backendApi.get<TeacherTimetableEntry[]>(
    '/teacher/classes'
  );
  return data;
}

/**
 * Fetch teacher's class-subject assignments.
 */
export async function fetchTeacherClassSubjects(): Promise<TeacherClass[]> {
  const { data } = await backendApi.get<TeacherClass[]>('/teacher/classes');
  return data;
}

/**
 * Fetch teacher's timetable for a specific date.
 * Defaults to today if no date provided.
 */
export async function fetchTeacherTodayTimetable(
  date?: string
): Promise<TeacherTimetableEntry[]> {
  const { data } = await backendApi.get<TeacherTimetableEntry[]>(
    '/teacher/timetable',
    { params: date ? { date } : undefined }
  );
  return data;
}

// ============================================================================
// TEACHER STATS
// ============================================================================

/**
 * Fetch teacher dashboard statistics.
 */
export async function fetchTeacherStats(): Promise<TeacherStats> {
  const { data } = await backendApi.get<TeacherStats>('/teacher/stats');
  return data;
}

/**
 * Fetch LMS dashboard statistics.
 */
export async function fetchLMSStats(): Promise<LMSStats> {
  const { data } = await backendApi.get<LMSStats>('/teacher/lms/stats');
  return data;
}

// ============================================================================
// ASSIGNMENTS & GRADES
// ============================================================================

/**
 * Fetch all assignments for the current teacher.
 */
export async function fetchTeacherAssignments(): Promise<TeacherAssignment[]> {
  const { data } = await backendApi.get<TeacherAssignment[]>(
    '/teacher/assignments'
  );
  return data;
}

/**
 * Fetch recent assignments with optional limit.
 */
export async function fetchRecentAssignments(
  limit = 5
): Promise<TeacherAssignment[]> {
  const { data } = await backendApi.get<TeacherAssignment[]>(
    '/teacher/assignments/recent',
    { params: { limit } }
  );
  return data;
}

/**
 * Fetch recent submissions with optional limit.
 */
export async function fetchRecentSubmissions(
  limit = 10
): Promise<AssignmentSubmission[]> {
  const { data } = await backendApi.get<AssignmentSubmission[]>(
    '/teacher/submissions/recent',
    { params: { limit } }
  );
  return data;
}

/**
 * Fetch student enrollments for a specific class.
 */
export async function fetchClassEnrollments(
  classId: string
): Promise<ClassEnrollment[]> {
  const { data } = await backendApi.get<ClassEnrollment[]>(
    `/teacher/classes/${classId}/enrollments`
  );
  return data;
}

/**
 * Fetch grades for a specific class and subject.
 */
export async function fetchClassGrades(
  classId: string,
  subjectId: string,
  termId?: string
): Promise<GradeRecord[]> {
  const { data } = await backendApi.get<GradeRecord[]>(
    `/teacher/classes/${classId}/subjects/${subjectId}/grades`,
    { params: termId ? { termId } : undefined }
  );
  return data;
}

/**
 * Fetch the current academic term.
 */
export async function fetchCurrentTerm(): Promise<Term | null> {
  const { data } = await backendApi.get<Term | null>('/teacher/term');
  return data;
}

// ============================================================================
// MATERIALS
// ============================================================================

/**
 * Fetch all course materials for the current teacher.
 */
export async function fetchTeacherMaterials(): Promise<TeacherMaterial[]> {
  const { data } = await backendApi.get<TeacherMaterial[]>('/teacher/materials');
  return data;
}

// ============================================================================
// TEACHER STUDENTS & MESSAGES
// ============================================================================

export interface TeacherStudent {
  id: string;
  first_name: string;
  last_name: string;
  admission_number?: string;
  class_name?: string;
}

export interface TeacherMessage {
  id: string;
  sender_id: string;
  recipient_id: string;
  subject: string;
  body: string;
  sent_at: string;
  read_at?: string;
}

/**
 * Fetch students for the current teacher's classes.
 */
export async function fetchTeacherStudents(): Promise<TeacherStudent[]> {
  const { data } = await backendApi.get<TeacherStudent[]>('/teacher/students');
  return data;
}

/**
 * Fetch messages for the current teacher.
 */
export async function fetchTeacherMessages(limit = 20): Promise<TeacherMessage[]> {
  const { data } = await backendApi.get<TeacherMessage[]>('/teacher/messages', {
    params: { limit },
  });
  return data;
}

// ============================================================================
// HOMEWORK ASSIGNMENTS
// ============================================================================

export interface HomeworkAssignment {
  id: string;
  tenant_id: string;
  class_id: string;
  subject_id: string;
  title: string;
  description?: string;
  due_date?: string;
  created_by: string;
  created_at: string;
}

export async function fetchHomeworkAssignments(tenantId: string, classId?: string): Promise<HomeworkAssignment[]> {
  const { data } = await backendApi.get<HomeworkAssignment[]>('/teacher/homework', {
    params: { classId },
  });
  return data;
}

export async function createHomeworkAssignment(homework: Omit<HomeworkAssignment, 'id' | 'tenant_id' | 'created_at'>): Promise<HomeworkAssignment> {
  const { data } = await backendApi.post<HomeworkAssignment>('/teacher/homework', homework);
  return data;
}

// ============================================================================
// TIMETABLE & CLASSES EXTENDED
// ============================================================================

export interface TeacherClassFromTimetable {
  id: string;
  class_id: string;
  class_name: string;
  subject_name?: string;
  grade_level?: string;
}

export async function fetchTeacherClassesFromTimetable(_staffId: string, _tenantId: string): Promise<TeacherClassFromTimetable[]> {
  const { data } = await backendApi.get<TeacherClassFromTimetable[]>('/teacher/classes/timetable');
  return data;
}

export async function fetchStudentCountForClasses(classIds: string[]): Promise<Record<string, number>> {
  const { data } = await backendApi.post<Record<string, number>>('/teacher/classes/student-count', { classIds });
  return data;
}

// ============================================================================
// MY CLASSES EXTENDED
// ============================================================================

export interface TeacherClassWithDetails extends TeacherClass {
  student_count?: number;
  grade_level_name?: string;
}

export interface ClassRosterStudent {
  id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  admission_number?: string;
}

export async function fetchTeacherClassesWithDetails(_userId: string, _tenantId: string): Promise<TeacherClassWithDetails[]> {
  const { data } = await backendApi.get<TeacherClassWithDetails[]>('/teacher/my-classes');
  return data;
}

export async function fetchClassRoster(_classId: string, _tenantId: string): Promise<ClassRosterStudent[]> {
  const { data } = await backendApi.get<ClassRosterStudent[]>(`/teacher/classes/${_classId}/roster`);
  return data;
}

// ============================================================================
// MATERIALS EXTENDED
// ============================================================================

export interface TeacherCourse {
  id: string;
  name: string;
  subject_id: string;
}

export interface TeacherMaterialItem extends TeacherMaterial {
  course_id?: string;
  course_name?: string;
}

export async function fetchTeacherSubjectsFromTimetable(_userId: string, _tenantId: string): Promise<TeacherCourse[]> {
  const { data } = await backendApi.get<TeacherCourse[]>('/teacher/subjects');
  return data;
}

export async function fetchTeacherMaterialsWithCourses(_userId: string, _tenantId: string): Promise<TeacherMaterialItem[]> {
  const { data } = await backendApi.get<TeacherMaterialItem[]>('/teacher/materials/with-courses');
  return data;
}

export interface DeleteMaterialParams {
  materialId: string;
  tenantId?: string;
}

export interface UploadMaterialParams {
  file: File;
  title: string;
  description?: string;
  courseId?: string;
}

export interface UploadMaterialResult {
  id: string;
  url: string;
}

export async function deleteCourseMaterial(params: DeleteMaterialParams): Promise<void> {
  await backendApi.delete(`/teacher/materials/${params.materialId}`);
}

export async function uploadCourseMaterial(params: UploadMaterialParams): Promise<UploadMaterialResult> {
  const formData = new FormData();
  formData.append('file', params.file);
  formData.append('title', params.title);
  if (params.description) formData.append('description', params.description);
  if (params.courseId) formData.append('courseId', params.courseId);
  const { data } = await backendApi.post<UploadMaterialResult>('/teacher/materials/upload', formData);
  return data;
}

// ============================================================================
// LMS DASHBOARD
// ============================================================================

export interface LMSDashboardStats {
  assignments: number;
  pending_submissions: number;
  forum_posts: number;
  materials: number;
}

export interface LMSAssignment {
  id: string;
  title: string;
  due_date?: string;
  submission_count?: number;
}

export interface LMSForumActivity {
  id: string;
  topic: string;
  replies: number;
  last_activity?: string;
}

export async function fetchLMSDashboardStats(_userId: string, _tenantId: string): Promise<LMSDashboardStats> {
  const { data } = await backendApi.get<LMSDashboardStats>('/teacher/lms/dashboard');
  return data;
}

export async function fetchLMSRecentAssignments(_userId: string, _tenantId: string, limit = 5): Promise<LMSAssignment[]> {
  const { data } = await backendApi.get<LMSAssignment[]>('/teacher/lms/assignments/recent', { params: { limit } });
  return data;
}

export async function fetchLMSForumActivity(_userId: string, _tenantId: string, limit = 5): Promise<LMSForumActivity[]> {
  const { data } = await backendApi.get<LMSForumActivity[]>('/teacher/lms/forum/recent', { params: { limit } });
  return data;
}

// ============================================================================
// TEACHER ANALYTICS
// ============================================================================

export interface TeacherClassSubjectCombo {
  class_id: string;
  class_name: string;
  subject_id: string;
  subject_name: string;
}

export interface ClassPerformanceData {
  class_id: string;
  average_score: number;
  pass_rate: number;
}

export interface TeacherAssignmentStats {
  total: number;
  graded: number;
  pending: number;
}

export async function fetchTeacherClassSubjectCombos(_userId: string): Promise<TeacherClassSubjectCombo[]> {
  const { data } = await backendApi.get<TeacherClassSubjectCombo[]>('/teacher/analytics/classes');
  return data;
}

export async function fetchTeacherClassPerformance(
  _userId: string,
  _tenantId: string,
  _classes: TeacherClassSubjectCombo[]
): Promise<ClassPerformanceData[]> {
  const { data } = await backendApi.get<ClassPerformanceData[]>('/teacher/analytics/performance');
  return data;
}

export async function fetchTeacherAssignmentStats(_userId: string, _tenantId: string): Promise<TeacherAssignmentStats> {
  const { data } = await backendApi.get<TeacherAssignmentStats>('/teacher/analytics/assignment-stats');
  return data;
}

// ============================================================================
// TEACHER ASSESSMENTS
// ============================================================================

export interface TeacherClassesAndSubjects {
  classes: { id: string; name: string }[];
  subjects: { id: string; name: string }[];
}

export interface TeacherAssessmentItem {
  id: string;
  title: string;
  type: string;
  date?: string;
  class_name?: string;
  subject_name?: string;
}

export interface CreateAssessmentParams {
  title: string;
  type: string;
  class_id: string;
  subject_id: string;
  date?: string;
  max_marks?: number;
}

export async function fetchTeacherClassesAndSubjects(_userId: string, _tenantId: string): Promise<TeacherClassesAndSubjects> {
  const { data } = await backendApi.get<TeacherClassesAndSubjects>('/teacher/classes-subjects');
  return data;
}

export async function fetchCurrentTermBySchool(_schoolId: string): Promise<Term | null> {
  const { data } = await backendApi.get<Term | null>('/academic/current-term');
  return data;
}

export async function fetchTeacherAssessmentsList(_userId: string, _tenantId: string): Promise<TeacherAssessmentItem[]> {
  const { data } = await backendApi.get<TeacherAssessmentItem[]>('/teacher/assessments');
  return data;
}

export async function createTeacherAssessment(params: CreateAssessmentParams): Promise<TeacherAssessmentItem> {
  const { data } = await backendApi.post<TeacherAssessmentItem>('/teacher/assessments', params);
  return data;
}

export async function deleteTeacherAssessment(assessmentId: string): Promise<void> {
  await backendApi.delete(`/teacher/assessments/${assessmentId}`);
}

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
  const { data } = await backendApi.get<TermItem[]>('/academic/terms');
  return data;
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

export interface GradeRosterData {
  students: {
    id: string;
    student_id: string;
    name: string;
    admission_number?: string;
    marks?: number;
    grade?: string;
  }[];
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

export async function fetchGradeRoster(
  _tenantId: string,
  assessmentId: string,
  _classId: string,
  _subjectId: string
): Promise<GradeRosterData> {
  const { data } = await backendApi.get<GradeRosterData>(`/teacher/assessments/${assessmentId}/roster`);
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
  const { data } = await backendApi.post<{ success: boolean }>(
    `/teacher/assessments/${assessmentId}/grades`,
    { grades }
  );
  return data;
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

export async function fetchCATs(_tenantId: string, classId: string, termId: string): Promise<CAT[]> {
  const { data } = await backendApi.get<CAT[]>('/teacher/cats', {
    params: { classId, termId },
  });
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

export async function fetchExamSlots(termId: string): Promise<ExamSlot[]> {
  const { data } = await backendApi.get<ExamSlot[]>('/exams/timetable/slots', {
    params: { term_id: termId },
  });
  return data;
}

export async function saveExamSlot(
  slot: {
    course_id: string;
    exam_date: string;
    start_time: string;
    end_time: string;
    venue: string;
    invigilator_id: string;
    term_id: string;
  },
  existingId?: string
): Promise<void> {
  if (existingId) {
    await backendApi.patch(`/exams/timetable/slots/${existingId}`, slot);
  } else {
    await backendApi.post('/exams/timetable/slots', slot);
  }
}

export async function deleteExamSlotById(slotId: string): Promise<void> {
  await backendApi.delete(`/exams/timetable/slots/${slotId}`);
}
