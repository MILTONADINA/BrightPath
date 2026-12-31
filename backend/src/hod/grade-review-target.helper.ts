import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import {
  type GradeReviewer,
  gradeReviewRefusal,
  logGradeReviewDenial,
  requireGradeReviewSchools,
  reviewableSubjectWhere,
} from './hod-grade-verify-capability.helper';
import {
  assessmentAtSchools,
  gradeAtSchools,
  schoolOfGrade,
} from './grade-row-school.helper';

/**
 * The target half of the grade review authorization path (the capability half
 * is hod-grade-verify-capability.helper.ts).
 *
 * Lookup order (no existence oracle): the capability is decided FIRST, then
 * the target is read with the granted schools in the query. A missing target,
 * a sibling-school target, another tenant's target and a target whose subject
 * has no department (or whose department has no school) all give the SAME
 * not-found answer, exactly as class-organization-access.helper.ts does for a
 * sibling-school class. A caller with no grant anywhere gets the same 403 for
 * every id, which says nothing about any target.
 *
 * Separation of duties (feature 01 FR-014: "A grade's submitter MUST NOT
 * approve their own grade"; FR-008 "Self-approval where forbidden (including
 * through another held role)"): the legacy grade row's author is `entered_by`,
 * so a reviewer who entered any target grade is refused whatever they hold.
 */

function gradesNotFound(): Error {
  return new NotFoundException('One or more grades were not found');
}

/** The grades-workflow not-found answer (ensureExists), byte for byte. */
function assessmentNotFound(assessmentId: string): Error {
  return new DomainException(
    ErrorCode.RESOURCE_NOT_FOUND,
    `Assessment ${assessmentId} not found`,
    { assessmentId },
  );
}

/**
 * Throw unless the reviewer holds `capabilities` (default BP-GRADE-APPROVE-001)
 * in the department school of EVERY grade in `gradeIds` and entered none of
 * them. Returns the distinct department ids of the grades.
 */
export async function assertGradesReviewable(
  prisma: PrismaService,
  tenantId: string,
  reviewer: GradeReviewer,
  gradeIds: readonly string[],
  options: {
    capabilities?: readonly RoleCapability[];
    notFound?: () => Error;
    /** Authoring acts (BP-GRADE-DRAFT-001): the author IS the actor. */
    allowAuthor?: boolean;
    /** Told each grade's department and own school, for role narrowing. */
    onGrade?: (departmentId: string, school: string | undefined) => void;
  } = {},
): Promise<string[]> {
  const ids = [...new Set(gradeIds)];
  const schools = await requireGradeReviewSchools(
    prisma,
    tenantId,
    reviewer,
    options.capabilities,
  );
  const grades = await prisma.grades.findMany({
    where: {
      deleted_at: null,
      id: { in: ids },
      tenant_id: tenantId,
      subjects: { is: reviewableSubjectWhere(tenantId) },
      AND: [gradeAtSchools(schools)],
    },
    select: {
      id: true,
      entered_by: true,
      organization_id: true,
      subjects: { select: { department_id: true } },
      class_sections: {
        select: {
          classes: { select: { organization_id: true } },
          programs: { select: { organization_id: true } },
        },
      },
    },
    take: ids.length,
  });
  if (
    grades.length !== ids.length ||
    grades.some(({ subjects }) => !subjects?.department_id)
  ) {
    logGradeReviewDenial('uncovered_department');
    throw (options.notFound ?? gradesNotFound)();
  }
  if (
    !options.allowAuthor &&
    grades.some((g) => g.entered_by === reviewer.userId)
  ) {
    throw gradeReviewRefusal('self_review');
  }
  for (const grade of grades) {
    options.onGrade?.(
      grade.subjects.department_id as string,
      schoolOfGrade(grade),
    );
  }
  return [
    ...new Set(
      grades.flatMap(({ subjects }) =>
        subjects.department_id ? [subjects.department_id] : [],
      ),
    ),
  ];
}

export interface AssessmentReviewOptions {
  /** Default [BP-GRADE-APPROVE-001]; release and publish pass both. */
  capabilities?: readonly RoleCapability[];
  /** The route's own historic missing-assessment answer. */
  notFound?: () => Error;
  /** Authoring acts (BP-GRADE-DRAFT-001): the author IS the actor. */
  allowAuthor?: boolean;
}

/**
 * Throw unless the reviewer holds `capabilities` (default
 * BP-GRADE-APPROVE-001) in the school of the assessment's subject department
 * and entered none of its live grades. `notFound` lets each route keep its own
 * historic missing-assessment body, so "not yours" and "not there" are
 * identical on that route.
 */
export function assertAssessmentReviewable(
  prisma: PrismaService,
  tenantId: string,
  assessmentId: string,
  reviewer: GradeReviewer,
  options: AssessmentReviewOptions = {},
): Promise<string[]> {
  return assertAssessmentsReviewable(
    prisma,
    tenantId,
    [assessmentId],
    reviewer,
    {
      capabilities: options.capabilities,
      notFound: options.notFound ?? (() => assessmentNotFound(assessmentId)),
    },
  );
}

/**
 * As assertAssessmentReviewable, for EVERY assessment in `assessmentIds`
 * (the assessment-batch publish): one missing, sibling-school, foreign-tenant
 * or department-less assessment refuses the whole batch with `notFound`.
 */
export async function assertAssessmentsReviewable(
  prisma: PrismaService,
  tenantId: string,
  assessmentIds: readonly string[],
  reviewer: GradeReviewer,
  options: AssessmentReviewOptions & { notFound: () => Error },
): Promise<string[]> {
  const ids = [...new Set(assessmentIds)];
  const schools = await requireGradeReviewSchools(
    prisma,
    tenantId,
    reviewer,
    options.capabilities,
  );
  const found = await prisma.assessments.findMany({
    where: {
      id: { in: ids },
      tenant_id: tenantId,
      subjects: { is: reviewableSubjectWhere(tenantId) },
      AND: [assessmentAtSchools(schools)],
    },
    select: { id: true },
    take: ids.length,
  });
  if (ids.length === 0 || found.length !== ids.length) {
    logGradeReviewDenial('uncovered_department');
    throw options.notFound();
  }
  // The acts write grades, so every live grade must be one of these schools'.
  const live = {
    tenant_id: tenantId,
    assessment_id: { in: ids },
    deleted_at: null,
  };
  const [all, held] = await Promise.all([
    prisma.grades.count({ where: live }),
    prisma.grades.count({
      where: { ...live, AND: [gradeAtSchools(schools)] },
    }),
  ]);
  if (all !== held) {
    logGradeReviewDenial('uncovered_department');
    throw options.notFound();
  }
  if (options.allowAuthor) return schools;
  const own = await prisma.grades.findFirst({
    where: {
      tenant_id: tenantId,
      assessment_id: { in: ids },
      deleted_at: null,
      entered_by: reviewer.userId,
    },
    select: { id: true },
  });
  if (own) throw gradeReviewRefusal('self_review');
  return schools;
}
