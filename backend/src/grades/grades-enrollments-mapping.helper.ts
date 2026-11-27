import type { PrismaService } from '../prisma/prisma.service';
import { letterToPoints } from './grades-academic.helper';
import { loadGradeRanges, type GradeRange } from './grades-scale.helper';

type EnrollmentWithCourse = {
  id: string;
  student_id: string;
  course_id: string;
  status: string | null;
  grade: string | null;
  enrollment_date: Date | null;
  courses: {
    course_code: string;
    course_name: string;
    credit_hours: number;
  } | null;
};

/** Shape consumed by apps/portal grades/academic.ts `StudentEnrollment`. */
export interface StudentEnrollmentRow {
  id: string;
  student_id: string;
  course_id: string;
  course_name?: string;
  course_code?: string;
  credit_hours: number;
  grade?: string;
  grade_points?: number;
  status: string;
  enrolled_at: string;
}

const COURSE_SELECT = {
  course_code: true,
  course_name: true,
  credit_hours: true,
} as const;

export const ENROLLMENT_SELECT = {
  id: true,
  student_id: true,
  course_id: true,
  status: true,
  grade: true,
  enrollment_date: true,
  // Typed for the shared cursor page (toCursorPage); not part of the response row.
  created_at: true,
  courses: { select: COURSE_SELECT },
} as const;

export function mapEnrollmentRow(
  enrollment: EnrollmentWithCourse,
  scale: GradeRange[] | null | undefined,
): StudentEnrollmentRow {
  // FR-002: points come only from the tenant scale; no scale means no points.
  const points = letterToPoints(enrollment.grade, scale);
  return {
    id: enrollment.id,
    student_id: enrollment.student_id,
    course_id: enrollment.course_id,
    course_name: enrollment.courses?.course_name,
    course_code: enrollment.courses?.course_code,
    credit_hours: enrollment.courses?.credit_hours ?? 0,
    grade: enrollment.grade ?? undefined,
    grade_points: points ?? undefined,
    status: enrollment.status ?? 'enrolled',
    enrolled_at: (enrollment.enrollment_date ?? new Date()).toISOString(),
  };
}

/** Map one row using the tenant's configured scale (loaded for this call). */
export async function mapEnrollmentRowFor(
  prisma: Pick<PrismaService, 'grading_systems'>,
  tenantId: string,
  enrollment: EnrollmentWithCourse,
): Promise<StudentEnrollmentRow> {
  return mapEnrollmentRow(enrollment, await loadGradeRanges(prisma, tenantId));
}

/** Map a page of rows with one scale load for the whole page. */
export async function mapRowsFor(
  prisma: Pick<PrismaService, 'grading_systems'>,
  tenantId: string,
  rows: EnrollmentWithCourse[],
): Promise<StudentEnrollmentRow[]> {
  const scale = await loadGradeRanges(prisma, tenantId);
  return rows.map((row) => mapEnrollmentRow(row, scale));
}
