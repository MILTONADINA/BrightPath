/**
 * Institution API — Secondary School (Form Streams, University Apps, Career, Prefect Board)
 */

import { backendApi } from '../backendApi';
import { mapDutyToDto } from './secondary-prefect-duty';

// ============================================================================
// TYPES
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
  conducted_by?: string; // derived server-side from counselor staff row; not sent on create
  created_at: string;
}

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

// ============================================================================
// API FUNCTIONS
// ============================================================================

export async function fetchSubjectCombinations(
  _tenantId?: string,
  streamType?: SubjectCombination['stream_type']
): Promise<SubjectCombination[]> {
  // Backend: GET /institution/secondary/subject-combinations (scoped by principal; no
  // server-side stream filter). First arg is the caller tenant id (ignored) so consumers
  // can pass it without an off-by-one shift; streamType is forwarded for parity only.
  const { data } = await backendApi.get<SubjectCombination[]>(
    '/institution/secondary/subject-combinations',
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

// Form Rankings & Tenant-aware overloads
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
    '/institution/secondary/subject-combinations',
    { params: streamType ? { streamType } : undefined }
  );
  return data;
}

// Prefect Board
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
  // Map to AppointPrefectDto (whitelist: student_id, position, appointment_date, term);
  // full object tripped forbidNonWhitelisted → 400. appointed_date → appointment_date.
  const body = { student_id: input.student_id, position: input.position, appointment_date: input.appointed_date };
  const { data } = await backendApi.post<PrefectBoardMember>('/institution/secondary/prefect-board', body);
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
    '/institution/secondary/prefect-duty-roster',
    { params: filters }
  );
  return data;
}

export async function createPrefectDutyAssignment(
  _tenantId: string,
  input: Omit<PrefectDutyAssignment, 'id' | 'tenant_id' | 'created_at' | 'prefect'>
): Promise<PrefectDutyAssignment> {
  // Backend: POST /institution/secondary/prefect-duty-roster (AssignPrefectDutyDto).
  const { data } = await backendApi.post<PrefectDutyAssignment>(
    '/institution/secondary/prefect-duty-roster',
    mapDutyToDto(input)
  );
  return data;
}
