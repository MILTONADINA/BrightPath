/**
 * Institution API — Junior Secondary School (Types & Core Functions)
 */

import { backendApi } from '../backendApi';
import { fetchAllNumberedRows, type PageResponse } from '../pagination';

// ============================================================================
// TYPES
// ============================================================================

export interface SubjectPathway {
  id: string;
  tenant_id: string;
  name: string;
  description?: string;
  required_subjects?: string[];
  elective_groups?: unknown;
  min_subjects?: number;
  max_subjects?: number;
  grade_levels?: number[];
  code?: string;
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

export interface StudentClubPage {
  data: StudentClub[];
  meta: {
    total: number;
    page: number;
    limit: number;
    hasMore: boolean;
    summary: { total: number; byCategory: Record<string, number> };
  };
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
  students?: {
    first_name: string;
    last_name: string;
  };
}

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

// ============================================================================
// API FUNCTIONS — Junior Secondary Core
// ============================================================================

export async function fetchSubjectPathways(
  _tenantId?: string
): Promise<SubjectPathway[]> {
  return fetchAllNumberedRows(
    (page) => backendApi.get<SubjectPathway[]>(
      '/institution/jss/subject-pathways',
      { params: { page, limit: 100 } },
    ) as unknown as Promise<PageResponse<SubjectPathway[]>>,
    { resource: 'JSS subject pathway directory' },
  );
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
    '/institution/jss/practical-assessments',
    { params: { subjectId, classId } }
  );
  return data;
}

export async function createPracticalAssessment(
  input: Omit<PracticalAssessment, 'id' | 'tenant_id' | 'created_at'>
): Promise<PracticalAssessment> {
  const { data } = await backendApi.post<PracticalAssessment>(
    '/institution/jss/practical-assessments',
    input
  );
  return data;
}

export async function fetchStudentClubs(
  category?: StudentClub['category']
): Promise<StudentClub[]> {
  return fetchAllNumberedRows(
    (page) => fetchStudentClubPage({ category, page, limit: 100 }),
    { resource: 'student club directory' },
  );
}

export async function fetchStudentClubPage({
  category,
  search,
  page = 1,
  limit = 25,
}: {
  category?: StudentClub['category'];
  search?: string;
  page?: number;
  limit?: number;
} = {}): Promise<StudentClubPage> {
  const response = await backendApi.get<StudentClub[]>(
    '/institution/junior-secondary/clubs',
    {
      params: {
        ...(category ? { category } : {}),
        ...(search?.trim() ? { search: search.trim() } : {}),
        page,
        limit,
      },
    },
  );
  const meta = (response as typeof response & { meta?: StudentClubPage['meta'] }).meta;
  if (!Array.isArray(response.data) || !meta || typeof meta.total !== 'number') {
    throw new Error('Student-club endpoint omitted authoritative pagination metadata');
  }
  return { data: response.data, meta };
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
  input: Omit<StudentClub, 'id' | 'tenant_id' | 'created_at' | 'is_active'>
): Promise<StudentClub> {
  const { data } = await backendApi.post<StudentClub>(
    '/institution/junior-secondary/clubs',
    input
  );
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
