import type { PrismaService } from '../prisma/prisma.service';
import { letterToPoints } from './grades-academic.helper';
import {
  learnerOrganizationId,
  loadGradeRanges,
  loadGradeRangesByOrganization,
  type GradeRange,
} from './grades-scale.helper';

type EnrollmentWithCourse = {
  id: string;
  student_id: string;
  course_id: string;
  status: string | null;
  grade: string | null;
  enrollment_date: Date | null;
  academic_period_version_id?: string | null;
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
  /** STRUCT-TERM-003: present only on an enrolment bound to a period. */
  academic_period_version_id?: string;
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
  academic_period_version_id: true,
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
    ...(enrollment.academic_period_version_id
      ? {
          academic_period_version_id: enrollment.academic_period_version_id,
        }
      : {}),
  };
}

/** Map one row using its learner's school scale (ADR-006). */
export async function mapEnrollmentRowFor(
  prisma: Pick<PrismaService, 'grading_systems' | 'students'>,
  tenantId: string,
  enrollment: EnrollmentWithCourse,
): Promise<StudentEnrollmentRow> {
  const organizationId = await learnerOrganizationId(
    prisma,
    tenantId,
    enrollment.student_id,
  );
  return mapEnrollmentRow(
    enrollment,
    await loadGradeRanges(prisma, tenantId, organizationId),
  );
}

/**
 * Map a page of rows. Each row is lettered by ITS learner's school scale
 * (ADR-006 / CTO-GRADE-SCALE-SCOPE-001): one lookup of the learners, then one
 * scale load per distinct school on the page. A learner not found here has no
 * school, so only tenant-wide systems apply to that row.
 */
export async function mapRowsFor(
  prisma: Pick<PrismaService, 'grading_systems' | 'students'>,
  tenantId: string,
  rows: EnrollmentWithCourse[],
): Promise<StudentEnrollmentRow[]> {
  const studentIds = [...new Set(rows.map((row) => row.student_id))];
  const students = studentIds.length
    ? await prisma.students.findMany({
        where: { tenant_id: tenantId, id: { in: studentIds } },
        select: { id: true, organization_id: true },
        take: studentIds.length,
      })
    : [];
  const orgByStudent = new Map(students.map((s) => [s.id, s.organization_id]));
  const rowOrganizations = rows.map(
    (row) => orgByStudent.get(row.student_id) ?? null,
  );
  const scales = await loadGradeRangesByOrganization(
    prisma,
    tenantId,
    rowOrganizations,
  );
  return rows.map((row, i) =>
    mapEnrollmentRow(row, scales.get(rowOrganizations[i]) ?? null),
  );
}
