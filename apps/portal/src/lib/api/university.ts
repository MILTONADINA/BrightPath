/**
 * University API Service
 * 
 * Handles all university-specific database operations for:
 * - Vice Chancellor Dashboard
 * - Dean Dashboard
 * - Lecturer Dashboard
 * - Registrar Dashboard
 * - DVC Dashboard
 * - Department Chair Dashboard
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface VCStats {
  students: number;
  staff: number;
  faculties: number;
  departments: number;
  programs: number;
  courses: number;
}

export interface Faculty {
  id: string;
  name: string;
  code: string;
  dean_id?: string | null;
  dean?: {
    first_name: string;
    last_name: string;
  } | null;
  description?: string | null;
  established_year?: number | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface CreateFacultyPayload {
  faculty_name: string;
  faculty_code: string;
  dean_id?: string;
  description?: string;
  established_year?: number;
}

export interface UpdateFacultyPayload {
  faculty_name?: string;
  faculty_code?: string;
  dean_id?: string | null;
  description?: string;
  established_year?: number;
  is_active?: boolean;
}

export interface PotentialDean {
  id: string;
  first_name: string;
  last_name: string;
}

export interface Announcement {
  id: string;
  title: string;
  created_at: string;
  priority?: string;
}

export interface Department {
  id: string;
  name: string;
  code?: string;
  faculty_id?: string;
  is_active: boolean;
}

export interface CourseSection {
  id: string;
  section_number?: string;
  status?: string;
  current_enrollment?: number;
  max_enrollment?: number;
  schedule?: string;
  university_courses?: {
    id: string;
    name: string;
    code?: string;
    credits?: number;
  };
}

export interface Student {
  id: string;
  first_name: string;
  last_name: string;
  admission_number?: string;
  email?: string;
  status: string;
  created_at: string;
}

export interface TranscriptRequest {
  id: string;
  status: string;
  request_type?: string;
  created_at: string;
  students?: {
    first_name: string;
    last_name: string;
    admission_number?: string;
  };
}

export interface ResearchProject {
  id: string;
  title: string;
  status?: string;
  funding_amount?: number;
  start_date?: string;
  end_date?: string;
}

export interface ThesisSubmission {
  id: string;
  title: string;
  status?: string;
  submission_date?: string;
  students?: {
    first_name: string;
    last_name: string;
  };
}

export interface StaffMember {
  id: string;
  user_id?: string;
  users?: {
    email?: string;
  };
}

export interface Course {
  id: string;
  code?: string;
  name: string;
  credits?: number;
  is_active?: boolean;
  course_sections?: CourseSection[];
}

// ============================================================================
// VC DASHBOARD API
// ============================================================================

export async function fetchVCStats(_tenantId: string): Promise<VCStats> {
  const response = await backendApi.get('/university/vc/stats');
  return response.data;
}

export async function fetchFaculties(_tenantId: string): Promise<Faculty[]> {
  const response = await backendApi.get('/university/faculties');
  return response.data;
}

export async function fetchVCAnnouncements(_tenantId: string): Promise<Announcement[]> {
  const response = await backendApi.get('/university/vc/announcements');
  return response.data;
}

// ============================================================================
// FACULTY CRUD API
// ============================================================================

export async function getFacultyById(id: string): Promise<Faculty> {
  const response = await backendApi.get(`/university/faculties/${id}`);
  return response.data;
}

export async function createFaculty(data: CreateFacultyPayload): Promise<Faculty> {
  const response = await backendApi.post('/university/faculties', data);
  return response.data;
}

export async function updateFaculty(id: string, data: UpdateFacultyPayload): Promise<Faculty> {
  const response = await backendApi.patch(`/university/faculties/${id}`, data);
  return response.data;
}

export async function deleteFaculty(id: string): Promise<{ success: boolean; message: string }> {
  const response = await backendApi.delete(`/university/faculties/${id}`);
  return response.data;
}

export async function fetchPotentialDeans(): Promise<PotentialDean[]> {
  const response = await backendApi.get('/university/potential-deans');
  return response.data;
}

// ============================================================================
// DEPARTMENT CRUD API
// ============================================================================

export interface Department {
  id: string;
  name: string;
  code: string;
  faculty_id: string;
  description?: string | null;
  chair_id?: string | null;
  is_active: boolean;
  faculty?: { name: string } | null;
  chair?: { first_name: string; last_name: string } | null;
  created_at?: string;
  updated_at?: string;
}

export interface CreateDepartmentPayload {
  name: string;
  code: string;
  faculty_id: string;
  description?: string;
  chair_id?: string;
}

export interface UpdateDepartmentPayload {
  name?: string;
  code?: string;
  faculty_id?: string;
  description?: string;
  chair_id?: string | null;
  is_active?: boolean;
}

export interface SimpleFaculty {
  id: string;
  name: string;
}

export async function fetchDepartments(): Promise<Department[]> {
  const response = await backendApi.get('/university/departments');
  return response.data;
}

export async function getDepartmentById(id: string): Promise<Department> {
  const response = await backendApi.get(`/university/departments/${id}`);
  return response.data;
}

export async function createDepartment(data: CreateDepartmentPayload): Promise<Department> {
  const response = await backendApi.post('/university/departments', data);
  return response.data;
}

export async function updateDepartment(id: string, data: UpdateDepartmentPayload): Promise<Department> {
  const response = await backendApi.patch(`/university/departments/${id}`, data);
  return response.data;
}

export async function deleteDepartment(id: string): Promise<{ success: boolean; message: string }> {
  const response = await backendApi.delete(`/university/departments/${id}`);
  return response.data;
}

export async function fetchFacultiesSimple(): Promise<SimpleFaculty[]> {
  const response = await backendApi.get('/university/faculties-simple');
  return response.data;
}

// ============================================================================
// DEAN DASHBOARD API
// ============================================================================

export interface DeanStats {
  departments: number;
  lecturers: number;
  students: number;
  courses: number;
}

export async function fetchDeanStats(_tenantId: string): Promise<DeanStats> {
  const response = await backendApi.get('/university/dean/stats');
  return response.data;
}

export async function fetchDeanDepartments(_tenantId: string): Promise<Department[]> {
  const response = await backendApi.get('/university/dean/departments');
  return response.data;
}

export async function fetchDeanCourseSections(_tenantId: string): Promise<CourseSection[]> {
  const response = await backendApi.get('/university/dean/sections');
  return response.data;
}

// ============================================================================
// LECTURER DASHBOARD API
// ============================================================================

export interface LecturerStats {
  myCourses: number;
  totalStudents: number;
  pendingGrades: number;
  upcomingClasses: number;
}

export async function fetchLecturerStats(_tenantId: string, _userId: string): Promise<LecturerStats> {
  // backend extracts tenantId and userId from token
  const response = await backendApi.get('/university/lecturer/stats');
  return response.data;
}

export async function fetchLecturerCourses(_tenantId: string, _userId: string): Promise<CourseSection[]> {
  const response = await backendApi.get('/university/lecturer/courses');
  return response.data;
}

// ============================================================================
// REGISTRAR DASHBOARD API
// ============================================================================

export interface RegistrarStats {
  totalStudents: number;
  activeEnrollments: number;
  pendingApplications: number;
  transcriptRequests: number;
}

export async function fetchRegistrarStats(_tenantId: string): Promise<RegistrarStats> {
  const response = await backendApi.get('/university/registrar/stats');
  return response.data;
}

export async function fetchRecentStudents(_tenantId: string): Promise<Student[]> {
  const response = await backendApi.get('/university/registrar/students');
  return response.data;
}

export async function fetchTranscriptRequests(_tenantId: string): Promise<TranscriptRequest[]> {
  const response = await backendApi.get('/university/registrar/transcripts');
  return response.data;
}

// ============================================================================
// DVC DASHBOARD API
// ============================================================================

export interface DVCStats {
  faculties: number;
  departments: number;
  researchProjects: number;
  thesisSubmissions: number;
}

export async function fetchDVCStats(_tenantId: string): Promise<DVCStats> {
  const response = await backendApi.get('/university/dvc/stats');
  return response.data;
}

export async function fetchDVCFaculties(_tenantId: string): Promise<(Faculty & { university_departments?: Department[] })[]> {
  const response = await backendApi.get('/university/dvc/faculties');
  return response.data;
}

export async function fetchResearchProjects(_tenantId: string): Promise<ResearchProject[]> {
  const response = await backendApi.get('/university/research');
  return response.data;
}

export async function fetchThesisSubmissions(_tenantId: string): Promise<ThesisSubmission[]> {
  const response = await backendApi.get('/university/dvc/thesis');
  return response.data;
}

// ============================================================================
// DEPARTMENT CHAIR DASHBOARD API
// ============================================================================

export interface DeptChairStats {
  courses: number;
  sections: number;
  staff: number;
  students: number;
}

export async function fetchDeptChairStats(_tenantId: string): Promise<DeptChairStats> {
  const response = await backendApi.get('/university/chair/stats');
  return response.data;
}

export async function fetchDeptCourses(_tenantId: string): Promise<Course[]> {
  const response = await backendApi.get('/university/chair/courses');
  return response.data;
}

export async function fetchDeptStaff(_tenantId: string): Promise<StaffMember[]> {
  const response = await backendApi.get('/university/chair/staff');
  return response.data;
}

export async function assignInstructorToSection(
  sectionId: string,
  instructorId: string
): Promise<void> {
  await backendApi.patch(`/university/chair/sections/${sectionId}`, {
    instructor_id: instructorId,
  });
}

export async function createCourseSection(params: {
  courseId: string;
  sectionNumber: string;
  semester: string;
  academicYearId: string;
  maxEnrollment?: number;
  status?: string;
}): Promise<void> {
  await backendApi.post('/university/chair/sections', params);
}
