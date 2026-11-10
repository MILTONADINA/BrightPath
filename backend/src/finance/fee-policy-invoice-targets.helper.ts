import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  cohortIncludes,
  studentOrganizationWhere,
} from './fee-policy-invoice-issue.helper';

/** One pass issues at most this many invoices; a larger section is refused, not truncated. */
export const SECTION_ISSUE_LIMIT = 200;

export interface IssueTarget {
  student_id: string;
  organization_id: string | null;
}

export interface IssueTargets {
  eligible: IssueTarget[];
  skipped: Array<{ student_id: string; reason: string }>;
}

type VersionCohort = {
  academic_year_id: string;
  organization_id: string | null;
  cohort_all_grades: boolean;
  cohort_grade_level_id: string | null;
};

/**
 * The one student named by the request: in scope, enrolled in the year, inside
 * the cohort, and in the school that owns the fee policy version. A student of
 * another school is not found (a version is never billed across schools).
 */
export async function resolveSingleStudentTarget(
  tx: Prisma.TransactionClient,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
  version: VersionCohort,
  studentId: string,
): Promise<IssueTargets> {
  const student = await tx.students.findFirst({
    where: {
      id: studentId,
      tenant_id: tenantId,
      deleted_at: null,
      ...studentOrganizationWhere(scope),
    },
    select: { id: true, organization_id: true },
  });
  if (!student) throw new NotFoundException('Student not found');
  if (
    version.organization_id !== null &&
    student.organization_id !== version.organization_id
  ) {
    throw new NotFoundException('Student not found');
  }
  const enrolment = await tx.student_enrollments.findFirst({
    where: {
      tenant_id: tenantId,
      student_id: studentId,
      academic_year_id: version.academic_year_id,
      status: 'enrolled',
      deleted_at: null,
    },
    select: { grade_level_id: true },
  });
  if (!enrolment) {
    throw new ConflictException(
      'Student is not enrolled in the academic year of this fee policy',
    );
  }
  if (!cohortIncludes(version, enrolment.grade_level_id)) {
    throw new ConflictException(
      'Student is outside the cohort of this fee policy',
    );
  }
  return {
    eligible: [
      { student_id: student.id, organization_id: student.organization_id },
    ],
    skipped: [],
  };
}

/** Every enrolled student of one class section, split by cohort. Bounded, never truncated. */
export async function resolveSectionTargets(
  tx: Prisma.TransactionClient,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
  version: VersionCohort,
  classSectionId: string,
): Promise<IssueTargets> {
  const rows = await tx.student_enrollments.findMany({
    where: {
      tenant_id: tenantId,
      class_section_id: classSectionId,
      academic_year_id: version.academic_year_id,
      status: 'enrolled',
      deleted_at: null,
      students: { deleted_at: null, ...studentOrganizationWhere(scope) },
    },
    select: {
      student_id: true,
      grade_level_id: true,
      students: { select: { organization_id: true } },
    },
    orderBy: { id: 'asc' },
    take: SECTION_ISSUE_LIMIT + 1,
  });
  if (rows.length > SECTION_ISSUE_LIMIT) {
    throw new ConflictException(
      `Class section exceeds the ${SECTION_ISSUE_LIMIT}-student issuance limit`,
    );
  }
  const targets: IssueTargets = { eligible: [], skipped: [] };
  for (const row of rows) {
    if (
      version.organization_id !== null &&
      row.students.organization_id !== version.organization_id
    ) {
      targets.skipped.push({
        student_id: row.student_id,
        reason: 'outside_version_school',
      });
      continue;
    }
    if (!cohortIncludes(version, row.grade_level_id)) {
      targets.skipped.push({
        student_id: row.student_id,
        reason: 'outside_cohort',
      });
      continue;
    }
    targets.eligible.push({
      student_id: row.student_id,
      organization_id: row.students.organization_id,
    });
  }
  return targets;
}
