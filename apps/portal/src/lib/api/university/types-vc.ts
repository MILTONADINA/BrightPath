/**
 * University API - Types, VC Dashboard & Faculty CRUD
 */

import { backendApi } from '../backendApi';
import { fetchAllUniversityPages } from './page-loader';

// ============================================================================
// TYPES
// ============================================================================

export interface VCStats { students: number; staff: number; faculties: number; departments: number; programs: number; courses: number; }

export interface Faculty {
  id: string; name: string; code: string; dean_id?: string | null;
  dean?: { first_name: string; last_name: string } | null; description?: string | null;
  established_year?: number | null; is_active: boolean; created_at?: string; updated_at?: string;
}

export interface CreateFacultyPayload { organization_id: string; faculty_name: string; faculty_code: string; dean_id?: string; description?: string; established_year?: number; }
export interface UpdateFacultyPayload { faculty_name?: string; faculty_code?: string; dean_id?: string | null; description?: string; established_year?: number; is_active?: boolean; }
export interface PotentialDean { id: string; first_name: string; last_name: string; }
export interface Announcement { id: string; title: string; created_at: string; priority?: string; }

export interface Department { id: string; name: string; code: string; faculty_id: string; description?: string | null; chair_id?: string | null; is_active: boolean; faculty?: { name: string } | null; chair?: { first_name: string; last_name: string } | null; created_at?: string; updated_at?: string; }

export interface CourseSection { id: string; section_number?: string; status?: string; current_enrollment?: number; max_enrollment?: number; schedule?: string; university_courses?: { id: string; name: string; code?: string; credits?: number }; }

export interface Student { id: string; first_name: string; last_name: string; admission_number?: string; email?: string; status: string; created_at: string; }
export interface TranscriptRequest { id: string; status: string; request_type?: string; created_at: string; students?: { first_name: string; last_name: string; admission_number?: string }; }
export interface ResearchProject { id: string; title: string; status?: string; funding_amount?: string; start_date?: string; end_date?: string; }
export interface ThesisSubmission { id: string; title: string; status?: string; submission_date?: string; students?: { first_name: string; last_name: string }; }
export interface StaffMember { id: string; user_id?: string; users?: { email?: string }; }
export interface Course { id: string; code?: string; name: string; credits?: number; is_active?: boolean; course_sections?: CourseSection[]; }

// ============================================================================
// VC DASHBOARD API
// ============================================================================

export async function fetchVCStats(_tenantId: string): Promise<VCStats> { const response = await backendApi.get('/university/vc/stats'); return response.data; }
export async function fetchFaculties(_tenantId: string): Promise<Faculty[]> {
  const faculties = await fetchAllUniversityPages<Faculty>('/university/structure/faculties');
  return faculties.sort((a, b) => a.name.localeCompare(b.name));
}
export async function fetchVCAnnouncements(_tenantId: string): Promise<Announcement[]> { const response = await backendApi.get('/university/vc/announcements'); return response.data; }

// ============================================================================
// FACULTY CRUD API
// ============================================================================

export async function getFacultyById(id: string): Promise<Faculty> { const response = await backendApi.get(`/university/faculties/${id}`); return response.data; }
export async function createFaculty(data: CreateFacultyPayload): Promise<Faculty> { const response = await backendApi.post('/university/faculties', data); return response.data; }
export async function updateFaculty(id: string, data: UpdateFacultyPayload): Promise<Faculty> { const response = await backendApi.patch(`/university/faculties/${id}`, data); return response.data; }
export async function deleteFaculty(id: string): Promise<{ success: boolean; message: string }> { const response = await backendApi.delete(`/university/faculties/${id}`); return response.data; }
export async function fetchPotentialDeans(): Promise<PotentialDean[]> { const response = await backendApi.get('/university/potential-deans'); return response.data; }

// ============================================================================
// DEPARTMENT CRUD API
// ============================================================================

export interface CreateDepartmentPayload { name: string; code: string; faculty_id: string; description?: string; chair_id?: string; }
export interface UpdateDepartmentPayload { name?: string; code?: string; faculty_id?: string; description?: string; chair_id?: string | null; is_active?: boolean; }
export interface SimpleFaculty { id: string; name: string; }

export async function fetchDepartments(): Promise<Department[]> {
  const departments = await fetchAllUniversityPages<Department>('/university/structure/departments');
  return departments.sort((a, b) => a.name.localeCompare(b.name));
}
export async function getDepartmentById(id: string): Promise<Department> { const response = await backendApi.get(`/university/departments/${id}`); return response.data; }
export async function createDepartment(data: CreateDepartmentPayload): Promise<Department> { const response = await backendApi.post('/university/departments', data); return response.data; }
export async function updateDepartment(id: string, data: UpdateDepartmentPayload): Promise<Department> { const response = await backendApi.patch(`/university/departments/${id}`, data); return response.data; }
export async function deleteDepartment(id: string): Promise<{ success: boolean; message: string }> { const response = await backendApi.delete(`/university/departments/${id}`); return response.data; }
export async function fetchFacultiesSimple(): Promise<SimpleFaculty[]> {
  return (await fetchFaculties('current-tenant')).map(({ id, name }) => ({ id, name }));
}
