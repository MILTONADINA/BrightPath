/**
 * University API - Dean, Lecturer, Registrar, DVC & Department Chair Dashboards
 */

import { backendApi } from '../backendApi';
import type { Department, CourseSection, Student, TranscriptRequest, Faculty, ResearchProject, StaffMember, Course } from './types-vc';
import { fetchAllUniversityPages } from './page-loader';

// ============================================================================
// DEAN DASHBOARD API
// ============================================================================

// `programs` and `scopeLabel` come from deanStats() in
// backend/src/university/university-dean-dashboard.helper.ts. The dean page used
// to print a literal 0 for Programs and the hard-coded string "Faculty of Science
// & Technology" as the subject of these figures; both are now measured/derived
// under the same resolved leader scope as the other counts. `scopeLabel` is null
// for tenant-wide readers (admin / VC / registrar) — they have no single faculty.
export interface DeanStats { departments: number; lecturers: number; students: number; courses: number; programs: number; scopeLabel: string | null; }

export async function fetchDeanStats(_tenantId: string): Promise<DeanStats> { const response = await backendApi.get('/university/dean/stats'); return response.data; }
export async function fetchDeanDepartments(_tenantId: string): Promise<Department[]> { const response = await backendApi.get('/university/dean/departments'); return response.data; }
export interface DeanCourseSectionPage {
  items: CourseSection[];
  total: number;
  period: null | {
    academicYearId: string;
    academicYearName: string;
    semesterName: string;
    semesterNumber: number;
  };
}
export async function fetchDeanCourseSections(_tenantId: string): Promise<DeanCourseSectionPage> { const response = await backendApi.get('/university/dean/sections'); return response.data; }

// ============================================================================
// LECTURER DASHBOARD API
// ============================================================================

export interface LecturerStats { myCourses: number; totalStudents: number; pendingGrades: number; upcomingClasses: number; }

export async function fetchLecturerStats(_tenantId: string, _userId: string): Promise<LecturerStats> { const response = await backendApi.get('/university/lecturer/stats'); return response.data; }
export async function fetchLecturerCourses(_tenantId: string, _userId: string): Promise<CourseSection[]> { const response = await backendApi.get('/university/lecturer/courses'); return response.data; }

// ============================================================================
// REGISTRAR DASHBOARD API
// ============================================================================

export interface RegistrarStats { totalStudents: number; activeEnrollments: number; pendingApplications: number | null; transcriptRequests: number; }

export async function fetchRegistrarStats(_tenantId: string): Promise<RegistrarStats> { const response = await backendApi.get('/university/registrar/stats'); return response.data; }
export async function fetchRecentStudents(_tenantId: string): Promise<Student[]> { const response = await backendApi.get('/university/registrar/students'); return response.data; }
export async function fetchTranscriptRequests(_tenantId: string): Promise<TranscriptRequest[]> { const response = await backendApi.get('/university/registrar/transcripts'); return response.data; }

// ============================================================================
// DVC DASHBOARD API
// ============================================================================

export interface DVCStats { faculties: number; departments: number; researchProjects: number; thesisSubmissions: number; pendingResearch: number; pendingTheses: number; }
export interface DVCPendingItem {
  id: string;
  title: string;
  status: string;
  students?: { first_name: string; last_name: string } | null;
}
export interface DVCPendingPage {
  items: DVCPendingItem[];
  meta: { page: number; limit: number; total: number; hasMore: boolean };
}

export async function fetchDVCStats(_tenantId: string): Promise<DVCStats> { const response = await backendApi.get('/university/dvc/stats'); return response.data; }
export async function fetchDVCFaculties(_tenantId: string): Promise<(Faculty & { university_departments?: Department[] })[]> { const response = await backendApi.get('/university/dvc/faculties'); return response.data; }
export async function fetchResearchProjects(_tenantId: string): Promise<ResearchProject[]> { const response = await backendApi.get('/university/research'); return response.data; }
// Feature 77 FR-025: the two thesis reads are keyset pages behind a school grant.
export interface DVCThesis {
  id: string;
  title: string;
  status: string;
  submission_date: string;
  students: { first_name: string; last_name: string };
}
export interface DVCThesisPage { items: DVCThesis[]; next_cursor: string | null; }
async function fetchThesisPage(url: string, cursor?: string): Promise<DVCThesisPage> {
  const response = cursor
    ? await backendApi.get<DVCThesisPage>(url, { params: { cursor } })
    : await backendApi.get<DVCThesisPage>(url);
  return response.data;
}
export async function fetchThesisSubmissions(_tenantId: string, cursor?: string): Promise<DVCThesisPage> { return fetchThesisPage('/university/dvc/thesis', cursor); }
export async function fetchPendingTheses(cursor?: string): Promise<DVCThesisPage> { return fetchThesisPage('/university/dvc/pending/thesis', cursor); }
export async function fetchDVCPending(kind: 'research', page: number): Promise<DVCPendingPage> {
  const response = await backendApi.get<DVCPendingPage>(`/university/dvc/pending/${kind}`, { params: { page, limit: 25 } });
  return response.data;
}

// ============================================================================
// DEPARTMENT CHAIR DASHBOARD API
// ============================================================================

export interface DeptChairStats { courses: number; sections: number; staff: number; students: number; }

export async function fetchDeptChairStats(_tenantId: string): Promise<DeptChairStats> { const response = await backendApi.get('/university/chair/stats'); return response.data; }
export async function fetchDeptCourses(_tenantId: string): Promise<Course[]> {
  const courses = await fetchAllUniversityPages<Course>('/university/chair/courses/page');
  return courses.sort((a, b) => (a.code ?? a.name).localeCompare(b.code ?? b.name));
}
export async function fetchDeptStaff(_tenantId: string): Promise<StaffMember[]> {
  return fetchAllUniversityPages<StaffMember>('/university/chair/staff/page');
}

export async function assignInstructorToSection(sectionId: string, instructorId: string): Promise<void> {
  await backendApi.patch(`/university/chair/sections/${sectionId}`, { instructor_id: instructorId });
}

export async function createCourseSection(params: { courseId: string; sectionNumber: string; semester: string; academicYearId: string; maxEnrollment?: number; status?: string }): Promise<void> {
  await backendApi.post('/university/chair/sections', params);
}
