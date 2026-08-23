/**
 * Classes API Service
 * 
 * Handles class/section management
 */

import { backendApi } from './backendApi';
import { unwrapPage } from './pagination';

// ============================================
// Types
// ============================================

export interface Class {
    id: string;
    tenant_id: string;
    name: string;
    grade_level_id: string;
    class_teacher_id?: string;
    capacity?: number;
    room?: string;
    academic_year_id: string;
    is_active: boolean;
    created_at: string;
    updated_at: string;
    grade_level?: { id: string; name: string; level: number };
    class_teacher?: { id: string; first_name: string; last_name: string };
    student_count?: number;
    // Backend returns _count object
    _count?: { student_enrollments: number };
}

export interface GradeLevel {
    id: string;
    tenant_id: string;
    name: string;
    level: number;
    description?: string;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface CreateClassInput {
    name: string;
    grade_level_id: string;
    class_teacher_id?: string;
    capacity?: number;
    room?: string;
    academic_year_id: string;
}

// ============================================
// API Functions
// ============================================

export async function fetchClasses(academicYearId?: string) {
    const { data } = await backendApi.get<Class[] | { data?: Class[] }>('/classes', {
        params: { academic_year_id: academicYearId }
    });
    // GET /classes returns a paginated `{ data, meta }` envelope (the backendApi
    // client already strips the outer `{ success, data }`), not a plain array.
    // Read the inner array before mapping to avoid `data.map is not a function`.
    const rows = Array.isArray(data) ? data : (data?.data ?? []);
    // Map backend _count to student_count if needed by UI
    return rows.map(c => ({
        ...c,
        student_count: c._count?.student_enrollments
    }));
}

export async function fetchClassById(id: string) {
    const { data } = await backendApi.get<Class>(`/classes/${id}`);
    return {
        ...data,
        student_count: data._count?.student_enrollments
    };
}

export async function fetchGradeLevels() {
    const { data } = await backendApi.get<GradeLevel[]>('/classes/grade-levels');
    return data;
}

export async function createClass(input: CreateClassInput) {
    const { data } = await backendApi.post<Class>('/classes', input);
    return data;
}

export async function updateClass(id: string, input: Partial<CreateClassInput>) {
    const { data } = await backendApi.patch<Class>(`/classes/${id}`, input);
    return data;
}

export async function deleteClass(id: string) {
    await backendApi.delete(`/classes/${id}`);
}

export async function getClassStudentCount(classId: string) {
    const { data } = await backendApi.get<number>(`/classes/${classId}/student-count`);
    return data;
}

/**
 * Create grade level
 */
export async function createGradeLevel(input: {
    tenant_id?: string;
    name: string;
    level: number;
    description?: string;
}) {
    const { data } = await backendApi.post<GradeLevel>('/classes/grade-levels', input);
    return data;
}

/**
 * Update grade level
 */
export async function updateGradeLevel(id: string, input: Partial<GradeLevel>) {
    const { data } = await backendApi.patch<GradeLevel>(`/classes/grade-levels/${id}`, input);
    return data;
}

/**
 * Delete grade level (soft delete)
 */
export async function deleteGradeLevel(id: string) {
    await backendApi.delete(`/classes/grade-levels/${id}`);
}

/**
 * Fetch class sections for dropdowns
 */
export async function fetchClassSections(): Promise<Array<{ id: string; name: string }>> {
  const response = await backendApi.get<
    Array<{ id: string; name: string }> | {
      data: Array<{ id: string; name: string }>;
      meta?: { hasMore?: boolean };
    }
  >('/classes/sections');
  return unwrapPage({ data: response.data }).data;
}

/**
 * Fetch courses with program and department info
 */
// The backend courses row uses the raw columns (course_code/course_name/
// credit_hours/programs); the table reads code/name/credits/program. Map at the
// boundary, else every column rendered blank.
function mapCourseRow(row: Record<string, unknown>): Record<string, unknown> {
  return {
    ...row,
    code: row.code ?? row.course_code,
    name: row.name ?? row.course_name,
    credits: row.credits ?? row.credit_hours,
    program: row.program ?? row.programs,
  };
}

export async function fetchCoursesWithRelations(params?: {
  search?: string;
}): Promise<Array<Record<string, unknown>>> {
  const { data } = await backendApi.get('/academic/courses', {
    params: params?.search ? { search: params.search } : undefined,
  });
  const rows = Array.isArray(data)
    ? data
    : ((data as { data?: Array<Record<string, unknown>> })?.data ?? []);
  return rows.map(mapCourseRow);
}

/**
 * Fetch a single course by id (with relations)
 */
export async function fetchCourseById(id: string): Promise<Record<string, unknown> | null> {
  const { data } = await backendApi.get(`/academic/courses/${id}`);
  return data ? mapCourseRow(data as Record<string, unknown>) : null;
}

/**
 * Update a course
 */
export async function updateCourse(
  id: string,
  input: { code?: string; name?: string; credits?: number | null; program_id?: string; department_id?: string | null }
): Promise<void> {
  // Map portal field names to the backend UpdateCourseDto contract. The DTO
  // whitelists course_code/course_name/credit_hours/program_id only (no
  // department_id), and @IsInt rejects null for credit_hours — so build a body
  // that includes only the keys actually provided.
  const body: {
    course_code?: string;
    course_name?: string;
    credit_hours?: number;
    program_id?: string;
  } = {};
  if (input.code !== undefined) body.course_code = input.code;
  if (input.name !== undefined) body.course_name = input.name;
  if (input.credits !== undefined && input.credits !== null) body.credit_hours = input.credits;
  if (input.program_id !== undefined) body.program_id = input.program_id;
  await backendApi.patch(`/academic/courses/${id}`, body);
}

/**
 * Delete a course
 */
export async function deleteCourse(id: string): Promise<void> {
  await backendApi.delete(`/academic/courses/${id}`);
}
