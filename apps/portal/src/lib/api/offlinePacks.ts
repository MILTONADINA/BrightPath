/**
 * Offline Packs API Service
 *
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface OfflinePack {
  id: string;
  name: string;
  description: string | null;
  size_bytes: number | null;
  courses?: { name: string } | null;
  departments?: { name: string } | null;
}

export interface PackFormData {
  name: string;
  description: string;
  courseId: string;
  departmentId: string;
}

export interface CourseOption {
  id: string;
  name: string;
}

export interface DepartmentOption {
  id: string;
  name: string;
}

// ============================================================================
// API FUNCTIONS
// ============================================================================

/**
 * Fetch offline packs.
 */
export async function fetchOfflinePacks(): Promise<OfflinePack[]> {
  const { data } = await backendApi.get<OfflinePack[]>('/lms/offline/packs');
  return data;
}

/**
 * Backend course row shape (academic-courses.controller GET /academic/courses).
 * The course label column is `course_name`; the dropdown wants `name`.
 */
interface BackendCourseRow {
  id: string;
  course_name?: string | null;
  name?: string | null;
}

/**
 * Fetch courses for dropdown.
 *
 * Hits the real tenant-scoped route `GET /academic/courses`
 * (academic-courses.controller.ts `@Controller('academic')` `@Get('courses')`).
 * The backend returns rows keyed by `course_name`, so normalise to `{ id, name }`
 * for the <Select> in OfflinePacksManagement.
 */
export async function fetchCoursesForPacks(): Promise<CourseOption[]> {
  const { data } = await backendApi.get<BackendCourseRow[]>(
    '/academic/courses'
  );
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.course_name ?? row.name ?? '',
  }));
}

/**
 * Fetch departments for dropdown.
 *
 * Hits the real tenant-scoped route `GET /departments`
 * (departments.controller.ts `@Controller('departments')` `@Get()`); rows
 * already expose `{ id, name }`.
 */
export async function fetchDepartmentsForPacks(): Promise<DepartmentOption[]> {
  const { data } = await backendApi.get<DepartmentOption[]>('/departments');
  return data ?? [];
}

/**
 * Create offline pack.
 */
export async function createOfflinePack(data: PackFormData): Promise<void> {
  await backendApi.post('/lms/offline/packs', {
    name: data.name,
    description: data.description,
    course_id: data.courseId || null,
    department_id: data.departmentId || null,
    manifest: {
      version: '1.0',
      files: [],
      created_at: new Date().toISOString(),
    },
    size_bytes: 0,
  });
}
