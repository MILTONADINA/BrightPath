/**
 * Tertiary Education API Service
 *
 * Handles programs, courses, registration, and transcripts for universities/colleges.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

export interface Program {
  id: string;
  tenant_id: string;
  organization_id: string;
  program_code: string;
  program_name: string;
  program_type: 'certificate' | 'diploma' | 'associate_degree' | 'bachelors' | 'masters' | 'doctorate' | 'postgraduate_diploma';
  faculty?: string | null;
  department?: string | null;
  duration_years: number;
  credit_hours_required?: number | null;
  description?: string | null;
  admission_requirements?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  // Display aliases the catalog/offerings pages read (program_name/code/type
  // are the canonical backend columns; these mirror them for the UI shape).
  name?: string;
  code?: string;
  level?: string;
  total_credits?: number | null;
}

/**
 * The backend `programs` table uses program_name/program_code/program_type
 * columns. The ProgramCatalog/CourseOfferings pages read name/code/level/
 * total_credits, so we bridge the two shapes here (mirrors the academic-admin
 * hook's toSimpleProgram mapper) — without this the list renders blank rows.
 */
function toCatalogProgram(row: Program): Program {
  return {
    ...row,
    name: row.program_name ?? '',
    code: row.program_code ?? '',
    level: row.program_type ?? '',
    total_credits: row.credit_hours_required ?? null,
  };
}

export interface Course {
  id: string;
  tenant_id: string;
  course_code: string;
  course_name: string;
  description?: string | null;
  credit_hours: number;
  theory_hours: number;
  practical_hours: number;
  level: number;
  is_elective: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CourseOffering {
  id: string;
  tenant_id: string;
  course_id: string;
  academic_year_id: string;
  semester: number;
  lecturer_id?: string | null;
  max_enrollment?: number | null;
  current_enrollment: number;
  venue?: string | null;
  schedule_details?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StudentProgramEnrollment {
  id: string;
  tenant_id: string;
  student_id: string;
  program_id: string;
  admission_year: number;
  expected_completion_year: number;
  registration_number: string;
  current_year_level: number;
  current_semester: number;
  status: 'active' | 'on_leave' | 'suspended' | 'graduated' | 'withdrawn' | 'deferred';
  cumulative_gpa?: number | null;
  total_credits_earned: number;
  created_at: string;
  updated_at: string;
}

export interface StudentCourseRegistration {
  id: string;
  tenant_id: string;
  student_id: string;
  course_offering_id: string;
  enrollment_id: string;
  registration_date: string;
  status: 'registered' | 'attending' | 'dropped' | 'withdrawn' | 'completed';
  grade?: string | null;
  grade_points?: number | null;
  marks?: number | null;
  remarks?: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Create academic program
 */
export async function createProgram(
  input: Omit<Program, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>
): Promise<Program> {
  const { data } = await backendApi.post<Program>('/academic/programs', input);
  return data;
}

/**
 * Fetch programs
 */
export async function fetchPrograms(
  organizationId?: string,
  isActive = true
): Promise<Program[]> {
  const { data } = await backendApi.get<Program[]>('/academic/programs', {
    params: { organizationId, isActive: String(isActive) },
  });
  return Array.isArray(data) ? data.map(toCatalogProgram) : [];
}

/**
 * Create course
 */
export async function createCourse(
  input: Omit<Course, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>
): Promise<Course> {
  const { data } = await backendApi.post<Course>('/academic/courses', input);
  return data;
}

/**
 * Fetch courses
 */
export async function fetchCourses(level?: number): Promise<Course[]> {
  const { data } = await backendApi.get<Course[]>('/academic/courses', {
    params: level ? { level: String(level) } : undefined,
  });
  return data;
}

/**
 * Create course offering
 */
export async function createCourseOffering(
  input: Omit<CourseOffering, 'id' | 'tenant_id' | 'current_enrollment' | 'created_at' | 'updated_at'>
): Promise<CourseOffering> {
  const { data } = await backendApi.post<CourseOffering>('/university/course-offerings', input);
  return data;
}

/**
 * Fetch course offerings
 */
export async function fetchCourseOfferings(
  academicYearId?: string,
  semester?: number
) {
  const { data } = await backendApi.get('/university/course-offerings', {
    params: { academicYearId, semester: semester?.toString() },
  });
  return data;
}

/**
 * Enroll student in program
 */
export async function enrollStudentInProgram(
  input: Omit<StudentProgramEnrollment, 'id' | 'tenant_id' | 'cumulative_gpa' | 'total_credits_earned' | 'created_at' | 'updated_at'>
): Promise<StudentProgramEnrollment> {
  const { data } = await backendApi.post<StudentProgramEnrollment>(
    '/university/enrollments',
    input
  );
  return data;
}

/**
 * Register student for course
 */
export async function registerStudentForCourse(
  studentId: string,
  courseOfferingId: string,
  enrollmentId: string
): Promise<StudentCourseRegistration> {
  const { data } = await backendApi.post<StudentCourseRegistration>(
    '/university/course-registrations',
    { studentId, courseOfferingId, enrollmentId }
  );
  return data;
}

/**
 * Fetch student course registrations
 */
export async function fetchStudentCourseRegistrations(
  studentId: string,
  enrollmentId?: string
) {
  const { data } = await backendApi.get('/university/course-registrations', {
    params: { studentId, enrollmentId },
  });
  return data;
}

/**
 * Update course grade
 */
export async function updateCourseGrade(
  registrationId: string,
  input: { marks: number; grade: string; grade_points: number }
): Promise<StudentCourseRegistration> {
  const { data } = await backendApi.patch<StudentCourseRegistration>(
    `/university/course-registrations/${registrationId}/grade`,
    input
  );
  return data;
}

/**
 * Generate transcript
 */
export async function generateTranscript(enrollmentId: string) {
  // University transcript generation is a documented product deferral — no
  // backend route yet. Degrade to an empty transcript rather than a load error.
  try {
    const { data } = await backendApi.get<{
      courses: StudentCourseRegistration[];
      totalCredits: number;
      gpa: number;
    }>(`/university/transcripts/${enrollmentId}`);
    return data;
  } catch {
    return { courses: [], totalCredits: 0, gpa: 0 };
  }
}
