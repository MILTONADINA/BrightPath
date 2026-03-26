/**
 * Institution-Specific API Service
 *
 * Handles all institution-type-specific database operations for:
 * - Pre-Primary / Kindergarten (ECD)
 * - Primary School
 * - Junior Secondary School
 * - Secondary School
 *
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES - Pre-Primary / Kindergarten
// ============================================================================

export interface DevelopmentalMilestone {
  id: string;
  tenant_id: string;
  name: string;
  domain: 'cognitive' | 'language' | 'physical' | 'social_emotional' | 'self_help' | 'creative';
  age_range_months_min?: number;
  age_range_months_max?: number;
  description?: string;
  indicators?: string[];
  created_at: string;
}

export interface ChildMilestoneProgress {
  id: string;
  tenant_id: string;
  student_id: string;
  milestone_id: string;
  status: 'not_started' | 'emerging' | 'developing' | 'achieved';
  observed_date?: string;
  notes?: string;
  recorded_by: string;
  created_at: string;
  milestone?: DevelopmentalMilestone;
}

export interface DailyActivityReport {
  id: string;
  tenant_id: string;
  student_id: string;
  report_date: string;
  mood: 'happy' | 'content' | 'fussy' | 'tired' | 'unwell';
  activities_summary?: string;
  learning_highlights?: string;
  areas_to_work_on?: string;
  bathroom_notes?: string;
  nap_summary?: string;
  meal_summary?: string;
  teacher_notes?: string;
  sent_to_parent: boolean;
  sent_at?: string;
  created_by: string;
  created_at: string;
}

export interface FeedingLog {
  id: string;
  tenant_id: string;
  student_id: string;
  log_date: string;
  meal_type: 'breakfast' | 'morning_snack' | 'lunch' | 'afternoon_snack' | 'other';
  amount_eaten: 'none' | 'little' | 'half' | 'most' | 'all';
  food_items?: string;
  notes?: string;
  recorded_by: string;
  created_at: string;
}

export interface NapLog {
  id: string;
  tenant_id: string;
  student_id: string;
  log_date: string;
  start_time: string;
  end_time?: string;
  quality: 'peaceful' | 'restless' | 'did_not_sleep';
  notes?: string;
  recorded_by: string;
  created_at: string;
}

export interface ToiletTrainingLog {
  id: string;
  tenant_id: string;
  student_id: string;
  log_date: string;
  log_time: string;
  event_type: 'potty_attempt' | 'success' | 'accident';
  initiated_by: 'child' | 'caregiver';
  notes?: string;
  recorded_by: string;
  created_at: string;
}

// ============================================================================
// TYPES - Primary School
// ============================================================================

export interface HomeworkAssignment {
  id: string;
  tenant_id: string;
  class_id: string;
  subject_id: string;
  title: string;
  description?: string;
  assigned_date: string;
  due_date: string;
  estimated_minutes?: number;
  max_points?: number;
  status: 'active' | 'closed';
  assigned_by: string;
  created_at: string;
  updated_at: string;
}

export interface HomeworkSubmission {
  id: string;
  tenant_id: string;
  homework_id: string;
  student_id: string;
  submitted_at?: string;
  status: 'pending' | 'submitted' | 'graded' | 'late';
  submission_notes?: string;
  points_awarded?: number;
  teacher_feedback?: string;
  graded_by?: string;
  graded_at?: string;
}

export interface ReadingLevel {
  id: string;
  tenant_id: string;
  student_id: string;
  assessment_date: string;
  reading_level: string;
  fluency_wpm?: number;
  accuracy_percent?: number;
  comprehension_score?: number;
  assessor_id: string;
  notes?: string;
  created_at: string;
}

export interface StudentPrefect {
  id: string;
  tenant_id: string;
  student_id: string;
  position: string;
  academic_year_id: string;
  appointed_date: string;
  end_date?: string;
  is_active: boolean;
  appointed_by: string;
  notes?: string;
  students?: {
    first_name: string;
    last_name: string;
  };
  created_at: string;
}

export interface ExamPrepModule {
  id: string;
  tenant_id: string;
  exam_type: 'KCPE' | 'KCSE' | 'BECE' | 'WASSCE' | 'NSC';
  subject_area: string;
  module_name: string;
  description?: string;
  resources?: object;
  practice_questions?: object;
  sequence_order?: number;
  is_active: boolean;
  created_at: string;
}

// ============================================================================
// TYPES - Junior Secondary School
// ============================================================================

export interface SubjectPathway {
  id: string;
  tenant_id: string;
  name: string;
  code: string;
  description?: string;
  required_subjects?: string[];
  elective_subjects?: string[];
  career_paths?: string[];
  is_active: boolean;
  created_at: string;
}

export interface StudentPathwaySelection {
  id: string;
  tenant_id: string;
  student_id: string;
  pathway_id: string;
  academic_year_id: string;
  selected_electives?: string[];
  selection_date: string;
  approved_by?: string;
  approved_at?: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
}

export interface PracticalAssessment {
  id: string;
  tenant_id: string;
  subject_id: string;
  class_id: string;
  title: string;
  description?: string;
  assessment_date: string;
  max_score: number;
  criteria?: object;
  created_by: string;
  created_at: string;
}

export interface StudentClub {
  id: string;
  tenant_id: string;
  name: string;
  category: 'academic' | 'sports' | 'arts' | 'service' | 'tech' | 'other';
  description?: string;
  patron_id?: string;
  meeting_schedule?: string;
  is_active: boolean;
  created_at: string;
}

export interface ClubMembership {
  id: string;
  tenant_id: string;
  club_id: string;
  student_id: string;
  role: 'member' | 'secretary' | 'treasurer' | 'vice_chair' | 'chairperson';
  joined_date: string;
  left_date?: string;
  is_active: boolean;
  created_at: string;
}

// ============================================================================
// TYPES - Secondary School
// ============================================================================

export interface SubjectCombination {
  id: string;
  tenant_id: string;
  name: string;
  code: string;
  stream_type: 'science' | 'arts' | 'commerce' | 'technical';
  compulsory_subjects?: string[];
  elective_subjects?: string[];
  max_students_per_stream?: number;
  is_active: boolean;
  created_at: string;
}

export interface FormStream {
  id: string;
  tenant_id: string;
  academic_year_id: string;
  form_level: number;
  stream_name: string;
  combination_id?: string;
  class_teacher_id?: string;
  max_capacity?: number;
  is_active: boolean;
  created_at: string;
}

export interface UniversityApplication {
  id: string;
  tenant_id: string;
  student_id: string;
  university_name: string;
  country: string;
  program_applied: string;
  application_date: string;
  deadline?: string;
  status: 'drafting' | 'submitted' | 'under_review' | 'accepted' | 'waitlisted' | 'rejected' | 'enrolled';
  application_ref?: string;
  notes?: string;
  updated_by?: string;
  created_at: string;
  updated_at: string;
}

export interface CareerAssessment {
  id: string;
  tenant_id: string;
  student_id: string;
  assessment_date: string;
  assessment_type: 'interest_inventory' | 'aptitude_test' | 'personality_assessment' | 'counselor_session';
  results?: object;
  recommended_careers?: string[];
  counselor_notes?: string;
  conducted_by: string;
  created_at: string;
}

// ============================================================================
// API FUNCTIONS - Pre-Primary / Kindergarten
// ============================================================================

export async function fetchDevelopmentalMilestones(
  domain?: string
): Promise<DevelopmentalMilestone[]> {
  const { data } = await backendApi.get<DevelopmentalMilestone[]>(
    '/institution/pre-primary/milestones',
    { params: domain ? { domain } : undefined }
  );
  return data;
}

export async function fetchChildMilestoneProgress(
  studentId: string
): Promise<ChildMilestoneProgress[]> {
  const { data } = await backendApi.get<ChildMilestoneProgress[]>(
    `/institution/pre-primary/students/${studentId}/milestones`
  );
  return data;
}

export async function recordMilestoneProgress(
  input: {
    student_id: string;
    milestone_id: string;
    status: ChildMilestoneProgress['status'];
    observed_date?: string;
    notes?: string;
  }
): Promise<ChildMilestoneProgress> {
  const { data } = await backendApi.post<ChildMilestoneProgress>(
    '/institution/pre-primary/milestones/progress',
    input
  );
  return data;
}

export async function fetchDailyActivityReports(
  studentId?: string,
  date?: string
): Promise<DailyActivityReport[]> {
  const { data } = await backendApi.get<DailyActivityReport[]>(
    '/institution/pre-primary/activity-reports',
    { params: { studentId, date } }
  );
  return data;
}

export async function createDailyActivityReport(
  input: Omit<DailyActivityReport, 'id' | 'tenant_id' | 'created_at'>
): Promise<DailyActivityReport> {
  const { data } = await backendApi.post<DailyActivityReport>(
    '/institution/pre-primary/activity-reports',
    input
  );
  return data;
}

export async function recordFeedingLog(
  input: Omit<FeedingLog, 'id' | 'tenant_id' | 'created_at'>
): Promise<FeedingLog> {
  const { data } = await backendApi.post<FeedingLog>(
    '/institution/pre-primary/feeding-logs',
    input
  );
  return data;
}

export async function recordNapLog(
  input: Omit<NapLog, 'id' | 'tenant_id' | 'created_at'>
): Promise<NapLog> {
  const { data } = await backendApi.post<NapLog>(
    '/institution/pre-primary/nap-logs',
    input
  );
  return data;
}

export async function fetchToiletTrainingLogs(
  studentId: string,
  startDate?: string,
  endDate?: string
): Promise<ToiletTrainingLog[]> {
  const { data } = await backendApi.get<ToiletTrainingLog[]>(
    `/institution/pre-primary/students/${studentId}/toilet-logs`,
    { params: { startDate, endDate } }
  );
  return data;
}

export async function recordToiletTrainingLog(
  input: Omit<ToiletTrainingLog, 'id' | 'tenant_id' | 'created_at'>
): Promise<ToiletTrainingLog> {
  const { data } = await backendApi.post<ToiletTrainingLog>(
    '/institution/pre-primary/toilet-logs',
    input
  );
  return data;
}

// ============================================================================
// API FUNCTIONS - Primary School
// ============================================================================

export async function fetchHomeworkAssignments(
  classId?: string,
  status?: 'active' | 'closed'
): Promise<HomeworkAssignment[]> {
  const { data } = await backendApi.get<HomeworkAssignment[]>(
    '/institution/primary/homework',
    { params: { classId, status } }
  );
  return data;
}

export async function createHomeworkAssignment(
  input: Omit<HomeworkAssignment, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>
): Promise<HomeworkAssignment> {
  const { data } = await backendApi.post<HomeworkAssignment>(
    '/institution/primary/homework',
    input
  );
  return data;
}

export async function fetchReadingLevels(
  classId?: string
): Promise<ReadingLevel[]> {
  const { data } = await backendApi.get<ReadingLevel[]>(
    '/institution/primary/reading-levels',
    { params: classId ? { classId } : undefined }
  );
  return data;
}

export async function recordReadingAssessment(
  input: Omit<ReadingLevel, 'id' | 'tenant_id' | 'created_at'>
): Promise<ReadingLevel> {
  const { data } = await backendApi.post<ReadingLevel>(
    '/institution/primary/reading-levels',
    input
  );
  return data;
}

export async function fetchStudentPrefects(
  academicYearId?: string
): Promise<StudentPrefect[]> {
  const { data } = await backendApi.get<StudentPrefect[]>(
    '/institution/primary/prefects',
    { params: academicYearId ? { academicYearId } : undefined }
  );
  return data;
}

export async function appointPrefect(
  input: Omit<StudentPrefect, 'id' | 'tenant_id' | 'created_at'>
): Promise<StudentPrefect> {
  const { data } = await backendApi.post<StudentPrefect>(
    '/institution/primary/prefects',
    input
  );
  return data;
}

export async function fetchExamPrepModules(
  examType: ExamPrepModule['exam_type']
): Promise<ExamPrepModule[]> {
  const { data } = await backendApi.get<ExamPrepModule[]>(
    '/institution/primary/exam-prep',
    { params: { examType } }
  );
  return data;
}

// ============================================================================
// API FUNCTIONS - Junior Secondary School
// ============================================================================

export async function fetchSubjectPathways(): Promise<SubjectPathway[]> {
  const { data } = await backendApi.get<SubjectPathway[]>(
    '/institution/junior-secondary/pathways'
  );
  return data;
}

export async function fetchStudentPathwaySelection(
  studentId: string
): Promise<StudentPathwaySelection | null> {
  const { data } = await backendApi.get<StudentPathwaySelection | null>(
    `/institution/junior-secondary/students/${studentId}/pathway`
  );
  return data;
}

export async function selectPathway(
  input: Omit<StudentPathwaySelection, 'id' | 'tenant_id' | 'created_at'>
): Promise<StudentPathwaySelection> {
  const { data } = await backendApi.post<StudentPathwaySelection>(
    '/institution/junior-secondary/pathways/select',
    input
  );
  return data;
}

export async function fetchPracticalAssessments(
  subjectId?: string,
  classId?: string
): Promise<PracticalAssessment[]> {
  const { data } = await backendApi.get<PracticalAssessment[]>(
    '/institution/junior-secondary/practical-assessments',
    { params: { subjectId, classId } }
  );
  return data;
}

export async function createPracticalAssessment(
  input: Omit<PracticalAssessment, 'id' | 'tenant_id' | 'created_at'>
): Promise<PracticalAssessment> {
  const { data } = await backendApi.post<PracticalAssessment>(
    '/institution/junior-secondary/practical-assessments',
    input
  );
  return data;
}

export async function fetchStudentClubs(
  category?: StudentClub['category']
): Promise<StudentClub[]> {
  const { data } = await backendApi.get<StudentClub[]>(
    '/institution/junior-secondary/clubs',
    { params: category ? { category } : undefined }
  );
  return data;
}

export async function fetchClubMemberships(
  clubId?: string,
  studentId?: string
): Promise<ClubMembership[]> {
  const { data } = await backendApi.get<ClubMembership[]>(
    '/institution/junior-secondary/club-memberships',
    { params: { clubId, studentId } }
  );
  return data;
}

export async function joinClub(
  input: Omit<ClubMembership, 'id' | 'tenant_id' | 'created_at'>
): Promise<ClubMembership> {
  const { data } = await backendApi.post<ClubMembership>(
    '/institution/junior-secondary/clubs/join',
    input
  );
  return data;
}

export async function createStudentClub(
  input: Omit<StudentClub, 'id' | 'tenant_id' | 'created_at'>
): Promise<StudentClub> {
  const { data } = await backendApi.post<StudentClub>(
    '/institution/junior-secondary/clubs',
    input
  );
  return data;
}

// ============================================================================
// API FUNCTIONS - Secondary School
// ============================================================================

export async function fetchSubjectCombinations(
  streamType?: SubjectCombination['stream_type']
): Promise<SubjectCombination[]> {
  const { data } = await backendApi.get<SubjectCombination[]>(
    '/institution/secondary/combinations',
    { params: streamType ? { streamType } : undefined }
  );
  return data;
}

export async function fetchFormStreams(
  academicYearId: string,
  formLevel?: number
): Promise<FormStream[]> {
  const { data } = await backendApi.get<FormStream[]>(
    '/institution/secondary/form-streams',
    { params: { academicYearId, formLevel } }
  );
  return data;
}

export async function fetchUniversityApplications(
  studentId?: string,
  status?: UniversityApplication['status']
): Promise<UniversityApplication[]> {
  const { data } = await backendApi.get<UniversityApplication[]>(
    '/institution/secondary/university-applications',
    { params: { studentId, status } }
  );
  return data;
}

export async function createUniversityApplication(
  input: Omit<UniversityApplication, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>
): Promise<UniversityApplication> {
  const { data } = await backendApi.post<UniversityApplication>(
    '/institution/secondary/university-applications',
    input
  );
  return data;
}

export async function updateUniversityApplication(
  id: string,
  input: Partial<UniversityApplication>
): Promise<UniversityApplication> {
  const { data } = await backendApi.patch<UniversityApplication>(
    `/institution/secondary/university-applications/${id}`,
    input
  );
  return data;
}

export async function fetchCareerAssessments(
  studentId: string
): Promise<CareerAssessment[]> {
  const { data } = await backendApi.get<CareerAssessment[]>(
    `/institution/secondary/students/${studentId}/career-assessments`
  );
  return data;
}

export async function createCareerAssessment(
  input: Omit<CareerAssessment, 'id' | 'tenant_id' | 'created_at'>
): Promise<CareerAssessment> {
  const { data } = await backendApi.post<CareerAssessment>(
    '/institution/secondary/career-assessments',
    input
  );
  return data;
}

// ============================================================================
// STATISTICS FUNCTIONS
// ============================================================================

export async function getPrePrimaryStats(): Promise<{
  totalMilestoneRecords: number;
  todayReports: number;
}> {
  const { data } = await backendApi.get<{
    totalMilestoneRecords: number;
    todayReports: number;
  }>('/institution/pre-primary/stats');
  return data;
}

export async function getPrimaryStats(): Promise<{
  activeHomework: number;
  activePrefects: number;
}> {
  const { data } = await backendApi.get<{
    activeHomework: number;
    activePrefects: number;
  }>('/institution/primary/stats');
  return data;
}

export async function getSecondaryStats(): Promise<{
  pendingApplications: number;
  activeCombinations: number;
}> {
  const { data } = await backendApi.get<{
    pendingApplications: number;
    activeCombinations: number;
  }>('/institution/secondary/stats');
  return data;
}

export async function getJuniorSecondaryStats(): Promise<{
  activePathways: number;
  clubCount: number;
}> {
  const { data } = await backendApi.get<{
    activePathways: number;
    clubCount: number;
  }>('/institution/junior-secondary/stats');
  return data;
}

// ============================================================================
// ACTIVITY ASSESSMENTS
// ============================================================================

export interface ActivityAssessment {
  id: string;
  tenant_id: string;
  student_id: string;
  activity_type: 'play' | 'art' | 'music' | 'sensory' | 'social' | 'cognitive' | 'language';
  activity_name: string;
  assessment_date: string;
  score?: number;
  max_score?: number;
  engagement_level?: 'high' | 'moderate' | 'low' | 'disengaged';
  skill_demonstrated?: string[];
  observations?: string;
  notes?: string;
  assessed_by: string;
  created_at: string;
  student?: {
    first_name: string;
    last_name: string;
  };
}

export interface ActivityAssessmentStats {
  total_assessments: number;
  average_score: number;
  completion_rate: number;
  by_activity_type: Array<{ type: string; count: number; avg_score: number }>;
  todayActivities: number;
  highEngagement: number;
}

export interface ActiveStudent {
  id: string;
  student_number: string;
  first_name: string;
  last_name: string;
  class_id?: string;
  class_name?: string;
  date_of_birth?: string;
  enrollment_date?: string;
}

export async function fetchActiveStudents(
  classId?: string
): Promise<ActiveStudent[]> {
  const { data } = await backendApi.get<ActiveStudent[]>('/institution/students/active', {
    params: classId ? { classId } : undefined,
  });
  return data;
}

export async function fetchActivityAssessments(
  studentId?: string,
  date?: string
): Promise<ActivityAssessment[]> {
  const { data } = await backendApi.get<ActivityAssessment[]>(
    '/institution/pre-primary/activity-assessments',
    { params: { studentId, date } }
  );
  return data;
}

export async function createActivityAssessment(
  input: Omit<ActivityAssessment, 'id' | 'tenant_id' | 'created_at'>
): Promise<ActivityAssessment> {
  const { data } = await backendApi.post<ActivityAssessment>(
    '/institution/pre-primary/activity-assessments',
    input
  );
  return data;
}

export async function getActivityAssessmentStats(
  studentId?: string
): Promise<ActivityAssessmentStats> {
  const { data } = await backendApi.get<ActivityAssessmentStats>(
    '/institution/pre-primary/activity-assessments/stats',
    { params: studentId ? { studentId } : undefined }
  );
  return data;
}

// ============================================================================
// KCPE PREP
// ============================================================================

export interface KCPEPrepModule {
  id: string;
  tenant_id: string;
  // Used by page
  subject: 'mathematics' | 'english' | 'kiswahili' | 'science' | 'social_studies' | 'religious_education';
  topic: string;
  subtopic?: string;
  difficulty_level: 'easy' | 'medium' | 'hard';
  // Additional fields
  subject_area?: string;
  module_name?: string;
  description?: string;
  topics?: Array<{ name: string; content: string }>;
  practice_questions?: Array<{ question: string; options: string[]; correct: number }>;
  sequence_order?: number;
  is_active: boolean;
  created_at: string;
}

export interface KCPEStudentProgress {
  id: string;
  student_id: string;
  module_id: string;
  status: 'not_started' | 'in_progress' | 'completed';
  score?: number;
  last_accessed?: string;
  completed_at?: string;
}

export async function fetchKCPEPrepModules(
  _tenantId: string,
  subject?: KCPEPrepModule['subject']
): Promise<KCPEPrepModule[]> {
  const { data } = await backendApi.get<KCPEPrepModule[]>(
    '/institution/primary/kcpe-prep/modules',
    { params: subject ? { subject } : undefined }
  );
  return data;
}

export async function fetchKCPEStudentProgress(
  _tenantId: string,
  studentId: string
): Promise<KCPEStudentProgress[]> {
  const { data } = await backendApi.get<KCPEStudentProgress[]>(
    `/institution/primary/kcpe-prep/students/${studentId}/progress`
  );
  return data;
}

export async function updateKCPEStudentProgress(
  _tenantId: string,
  studentId: string,
  moduleId: string,
  progress: Partial<KCPEStudentProgress> & { attempts?: number; time_spent_minutes?: number }
): Promise<KCPEStudentProgress> {
  const { data } = await backendApi.patch<KCPEStudentProgress>(
    `/institution/primary/kcpe-prep/students/${studentId}/modules/${moduleId}/progress`,
    progress
  );
  return data;
}

// KCPE stats and additional module types
export interface KCPEStats {
  totalModules: number;
  completedModules: number;
  progressPercent: number;
  averageScore: number;
}

export async function getKCPEStats(
  _tenantId: string,
  studentId?: string
): Promise<KCPEStats> {
  const { data } = await backendApi.get<KCPEStats>(
    '/institution/primary/kcpe-prep/stats',
    { params: studentId ? { studentId } : undefined }
  );
  return data;
}

// ============================================================================
// JSS PRACTICAL ASSESSMENTS
// ============================================================================

export interface JSSPracticalAssessment {
  id: string;
  tenant_id: string;
  subject: string;
  assessment_name: string;
  description?: string;
  max_score: number;
  skills_assessed?: string[];
  assessment_date: string;
  created_by: string;
  created_at: string;
}

export interface JSSPracticalScore {
  id: string;
  assessment_id: string;
  student_id: string;
  score: number;
  teacher_comments?: string;
  created_at: string;
  student?: {
    first_name: string;
    last_name: string;
  };
}

export async function fetchJSSPracticalAssessments(
  _tenantId: string
): Promise<JSSPracticalAssessment[]> {
  const { data } = await backendApi.get<JSSPracticalAssessment[]>(
    '/institution/junior-secondary/practical-assessments'
  );
  return data;
}

export async function createJSSPracticalAssessment(
  _tenantId: string,
  input: Omit<JSSPracticalAssessment, 'id' | 'tenant_id' | 'created_at'>
): Promise<JSSPracticalAssessment> {
  const { data } = await backendApi.post<JSSPracticalAssessment>(
    '/institution/junior-secondary/practical-assessments',
    input
  );
  return data;
}

export async function fetchJSSPracticalScores(
  _tenantId: string,
  assessmentId: string
): Promise<JSSPracticalScore[]> {
  const { data } = await backendApi.get<JSSPracticalScore[]>(
    `/institution/junior-secondary/practical-assessments/${assessmentId}/scores`
  );
  return data;
}

export async function recordJSSPracticalScore(
  _tenantId: string,
  assessmentId: string,
  studentId: string,
  score: number,
  comments?: string
): Promise<JSSPracticalScore> {
  const { data } = await backendApi.post<JSSPracticalScore>(
    `/institution/junior-secondary/practical-assessments/${assessmentId}/scores`,
    { studentId, score, teacher_comments: comments }
  );
  return data;
}

// ============================================================================
// JSS CAREER EXPLORATION
// ============================================================================

export interface CareerExplorationActivity {
  id: string;
  tenant_id: string;
  activity_type: 'interest_survey' | 'career_talk' | 'site_visit' | 'job_shadowing' | 'skills_workshop' | 'mentorship';
  title: string;
  description?: string;
  career_cluster?: string;
  date: string;
  facilitator?: string;
  max_participants?: number;
  is_completed: boolean;
  created_by?: string;
  created_at: string;
}

export interface StudentCareerInterest {
  id: string;
  student_id: string;
  career_cluster: string;
  interest_level: 'low' | 'medium' | 'high';
  notes?: string;
  recorded_at: string;
}

export async function fetchCareerExplorationActivities(
  _tenantId: string,
  upcomingOnly?: boolean
): Promise<CareerExplorationActivity[]> {
  const { data } = await backendApi.get<CareerExplorationActivity[]>(
    '/institution/junior-secondary/career-exploration/activities',
    { params: upcomingOnly ? { upcoming: true } : undefined }
  );
  return data;
}

export async function createCareerExplorationActivity(
  _tenantId: string,
  input: Omit<CareerExplorationActivity, 'id' | 'tenant_id' | 'created_at'>
): Promise<CareerExplorationActivity> {
  const { data } = await backendApi.post<CareerExplorationActivity>(
    '/institution/junior-secondary/career-exploration/activities',
    input
  );
  return data;
}

export async function fetchStudentCareerInterests(
  _tenantId: string,
  studentId: string
): Promise<StudentCareerInterest[]> {
  const { data } = await backendApi.get<StudentCareerInterest[]>(
    `/institution/junior-secondary/career-exploration/students/${studentId}/interests`
  );
  return data;
}

export async function recordStudentCareerInterest(
  _tenantId: string,
  studentId: string,
  careerCluster: string,
  interestLevel: 'low' | 'medium' | 'high',
  notes?: string
): Promise<StudentCareerInterest> {
  const { data } = await backendApi.post<StudentCareerInterest>(
    `/institution/junior-secondary/career-exploration/students/${studentId}/interests`,
    { career_cluster: careerCluster, interest_level: interestLevel, notes }
  );
  return data;
}

// ============================================================================
// BECE PREP (Ghana Junior Secondary)
// ============================================================================

export interface BECEPrepModule {
  id: string;
  tenant_id: string;
  subject: string;
  topic: string;
  difficulty_level: 'easy' | 'medium' | 'hard';
  learning_objectives?: string[];
  content?: string;
  resources?: Array<{ name: string; url: string }>;
  is_active: boolean;
  created_at: string;
}

export async function fetchBECEPrepModules(
  _tenantId: string,
  subject?: string
): Promise<BECEPrepModule[]> {
  const { data } = await backendApi.get<BECEPrepModule[]>(
    '/institution/junior-secondary/bece-prep/modules',
    { params: subject ? { subject } : undefined }
  );
  return data;
}

// ============================================================================
// SECONDARY SCHOOL FORM STREAMING & RANKINGS
// ============================================================================

export interface FormStudentRanking {
  id: string;
  tenant_id: string;
  student_id: string;
  form_level: number;
  term_id?: string;
  total_marks: number;
  average_marks: number;
  grade?: string;
  rank_in_form?: number;
  rank_in_stream?: number;
  student?: {
    first_name: string;
    last_name: string;
    student_number?: string;
  };
  created_at: string;
}

export async function fetchFormRankingHistory(
  _tenantId: string,
  filters?: { formLevel?: number; termId?: string }
): Promise<FormStudentRanking[]> {
  const { data } = await backendApi.get<FormStudentRanking[]>(
    '/institution/secondary/form-rankings',
    { params: filters }
  );
  return data;
}

// Tenant-aware overloads for existing secondary functions
export async function fetchFormStreamsWithTenant(
  _tenantId: string,
  academicYearId: string,
  formLevel?: number
): Promise<FormStream[]> {
  const { data } = await backendApi.get<FormStream[]>(
    '/institution/secondary/form-streams',
    { params: { academicYearId, formLevel } }
  );
  return data;
}

export async function fetchSubjectCombinationsWithTenant(
  _tenantId: string,
  streamType?: SubjectCombination['stream_type']
): Promise<SubjectCombination[]> {
  const { data } = await backendApi.get<SubjectCombination[]>(
    '/institution/secondary/combinations',
    { params: streamType ? { streamType } : undefined }
  );
  return data;
}

// ============================================================================
// SECONDARY SCHOOL PREFECT BOARD
// ============================================================================

export interface PrefectBoardMember {
  id: string;
  tenant_id: string;
  academic_year_id: string;
  student_id: string;
  position: string;
  category: 'school' | 'house' | 'class' | 'department';
  house_name?: string;
  responsibilities?: string[];
  appointed_date: string;
  is_active: boolean;
  appointed_by?: string;
  created_at: string;
  student?: {
    id: string;
    first_name: string;
    last_name: string;
    photo_url?: string;
    student_number?: string;
  };
}

export interface PrefectDutyAssignment {
  id: string;
  tenant_id: string;
  prefect_id: string;
  duty_date: string;
  duty_type: string;
  time_slot?: string;
  location?: string;
  notes?: string;
  is_completed: boolean;
  created_at: string;
  prefect?: PrefectBoardMember;
}

export async function fetchPrefectBoard(
  _tenantId: string,
  academicYearId: string,
  category?: PrefectBoardMember['category']
): Promise<PrefectBoardMember[]> {
  const { data } = await backendApi.get<PrefectBoardMember[]>(
    '/institution/secondary/prefect-board',
    { params: { academicYearId, category } }
  );
  return data;
}

export async function appointPrefectBoardMember(
  _tenantId: string,
  input: Omit<PrefectBoardMember, 'id' | 'tenant_id' | 'created_at' | 'student'>
): Promise<PrefectBoardMember> {
  const { data } = await backendApi.post<PrefectBoardMember>(
    '/institution/secondary/prefect-board',
    input
  );
  return data;
}

export async function removePrefectBoardMember(
  prefectId: string
): Promise<void> {
  await backendApi.delete(`/institution/secondary/prefect-board/${prefectId}`);
}

export async function fetchPrefectDutyRoster(
  _tenantId: string,
  filters?: { startDate?: string; endDate?: string }
): Promise<PrefectDutyAssignment[]> {
  const { data } = await backendApi.get<PrefectDutyAssignment[]>(
    '/institution/secondary/prefect-duties',
    { params: filters }
  );
  return data;
}

export async function createPrefectDutyAssignment(
  _tenantId: string,
  input: Omit<PrefectDutyAssignment, 'id' | 'tenant_id' | 'created_at' | 'prefect'>
): Promise<PrefectDutyAssignment> {
  const { data } = await backendApi.post<PrefectDutyAssignment>(
    '/institution/secondary/prefect-duties',
    input
  );
  return data;
}
