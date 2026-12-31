/**
 * Classes API Service
 *
 * Handles class/section management
 */

import { backendApi } from './backendApi';
import { postClass } from './classes-create';
import { fetchAllNumberedRows, fetchAllRows, type PageMeta } from './pagination';
import type { Course } from '@/types/database';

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
  const rows = await fetchAllNumberedRows<Class>(
    async (page) => {
      const response = await backendApi.get<Class[] | { data?: Class[]; meta?: PageMeta }>(
        '/classes',
        {
          params: { academic_year_id: academicYearId, page, limit: 100 },
        }
      );
      const body = response.data;
      if (Array.isArray(body)) {
        const meta = (response as typeof response & { meta?: PageMeta }).meta;
        // Compatibility with the pre-pagination server, whose array was the
        // complete response. The canonical server always supplies page meta.
        return { data: body, meta: meta ?? { hasMore: false } };
      }
      return { data: body.data ?? [], meta: body.meta };
    },
    { resource: 'Classes' }
  );
  // Map backend _count to student_count if needed by UI
  return rows.map((c) => ({
    ...c,
    student_count: c._count?.student_enrollments,
  }));
}

export async function fetchClassById(id: string) {
  const { data } = await backendApi.get<Class>(`/classes/${id}`);
  return {
    ...data,
    student_count: data._count?.student_enrollments,
  };
}

export async function fetchGradeLevels() {
  const { data } = await backendApi.get<GradeLevel[]>('/classes/grade-levels');
  return data;
}

export async function createClass(input: CreateClassInput) {
  const { data } = await postClass<Class>(input);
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
  return fetchAllRows<Array<{ id: string; name: string }>[number]>(
    async (after) => {
      const response = await backendApi.get<
        | Array<{ id: string; name: string }>
        | {
            data: Array<{ id: string; name: string }>;
            meta?: PageMeta;
          }
      >('/classes/sections', { params: { limit: 100, ...(after ? { after } : {}) } });
      const body = response.data;
      return Array.isArray(body)
        ? {
            data: body,
            meta: (response as typeof response & { meta?: PageMeta }).meta ?? { hasMore: false },
          }
        : { data: body.data, meta: body.meta };
    },
    { resource: 'Class sections' }
  );
}

/**
 * Fetch courses with program and department info
 */
// The backend courses row uses the raw columns (course_code/course_name/
// credit_hours/programs); the table reads code/name/credits/program. Map at the
// boundary, else every column rendered blank.
type CourseWireRow = Course & Record<string, unknown> & {
  code?: string; name?: string; credits?: number; programs?: { id: string; name: string };
};
/** A course row carrying both raw and display column names. */
export type CourseRow = CourseWireRow & { code: string; name: string; credits: number };

function mapCourseRow(row: CourseWireRow): CourseRow {
  return {
    ...row,
    code: row.code ?? row.course_code,
    name: row.name ?? row.course_name,
    credits: row.credits ?? row.credit_hours,
    program: row.program ?? row.programs,
  };
}

export interface CoursePageParams {
  search?: string;
  programId?: string;
  page?: number;
  limit?: number;
}

export interface CoursePage {
  data: CourseRow[];
  meta: { total: number; page: number; limit: number; hasMore: boolean };
}

/** Fetch one authoritative management page; never reinterpret a bare array as complete. */
export async function fetchCoursePageWithRelations(
  params: CoursePageParams = {}
): Promise<CoursePage> {
  const response = await backendApi.get<{
    data?: CourseWireRow[];
    meta?: { total?: number; page?: number; limit?: number; hasMore?: boolean };
  }>('/academic/courses', {
    params: {
      ...(params.search ? { search: params.search } : {}),
      ...(params.programId ? { program_id: params.programId } : {}),
      page: params.page ?? 1,
      limit: params.limit ?? 25,
    },
  });
  const body = response.data;
  const meta = body.meta;
  if (
    !Array.isArray(body.data) ||
    typeof meta?.total !== 'number' ||
    typeof meta.page !== 'number' ||
    typeof meta.limit !== 'number' ||
    typeof meta.hasMore !== 'boolean'
  ) {
    throw new Error('Course page omitted authoritative pagination metadata');
  }
  return {
    data: body.data.map(mapCourseRow),
    meta: {
      total: meta.total,
      page: meta.page,
      limit: meta.limit,
      hasMore: meta.hasMore,
    },
  };
}

export async function fetchCoursesWithRelations(params?: {
  search?: string;
  programId?: string;
}): Promise<CourseRow[]> {
  return fetchAllNumberedRows<CourseRow>(
    async (page) => {
      return fetchCoursePageWithRelations({ ...params, page, limit: 100 });
    },
    { resource: 'Course catalogue' }
  );
}

/**
 * Fetch a single course by id (with relations)
 */
export async function fetchCourseById(id: string): Promise<CourseRow | null> {
  const { data } = await backendApi.get<CourseWireRow | null>(`/academic/courses/${id}`);
  return data ? mapCourseRow(data) : null;
}

/**
 * Update a course
 */
export async function updateCourse(
  id: string,
  input: {
    code?: string;
    name?: string;
    credits?: number | null;
    program_id?: string;
    department_id?: string | null;
  }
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
