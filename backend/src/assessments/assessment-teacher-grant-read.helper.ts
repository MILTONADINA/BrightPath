import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { TeacherGrantReadRequest } from '../attendance/teacher-grant-read.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  assignmentMatchesTarget,
  loadEffectiveTeachingAssignments,
} from '../teacher/teacher-effective-assignment.helper';
import {
  assertAssessmentReadable,
  type AssessmentReadCaller,
} from './assessment-read.helper';

export const ASSESSMENT_NOT_TAUGHT =
  'You can only read an assessment for a class and subject you teach';

/** The caller of one assessment read, as its route's guards admitted it. */
export function readCaller(req: TeacherGrantReadRequest): AssessmentReadCaller {
  return {
    userId: req.user.sub,
    roles: req.authorizedRoles ?? req.userRoles ?? [],
    teacherGrantSchools: req.teacherGrantSchools,
  };
}

/**
 * Admit GET /assessments/:id and return the where-clause the row must be read
 * with. A labelled caller keeps assertAssessmentReadable's decision.
 *
 * INV-AUTHZ-046 grant path (FR-004), as the draft cohort read
 * (readGradeDraftCohort): the assessment inside the tenant AND a granted
 * school (404 otherwise), then a live teaching assignment for its class and
 * subject (403 otherwise). A role label plays no part.
 */
export async function assertAssessmentByIdReadable(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  caller: AssessmentReadCaller,
): Promise<Prisma.assessmentsWhereInput> {
  if (!caller.teacherGrantSchools) {
    await assertAssessmentReadable(prisma, id, tenantId, caller);
    return { id, tenant_id: tenantId };
  }
  if (!caller.userId) throw new ForbiddenException('Missing caller identity');
  const where: Prisma.assessmentsWhereInput = {
    id,
    tenant_id: tenantId,
    classes: {
      is: {
        tenant_id: tenantId,
        organization_id: { in: [...caller.teacherGrantSchools] },
      },
    },
  };
  const assessment = await prisma.assessments.findFirst({
    where,
    select: {
      class_section_id: true,
      subject_id: true,
      classes: { select: { organization_id: true } },
    },
  });
  if (!assessment) {
    throw new NotFoundException(`Assessment with ID ${id} not found`);
  }
  const { class_section_id: parentClassId, subject_id: subjectId } = assessment;
  const organizationId = assessment.classes?.organization_id;
  if (!parentClassId || !subjectId || !organizationId) {
    throw new ForbiddenException(ASSESSMENT_NOT_TAUGHT);
  }
  const assignments = await loadEffectiveTeachingAssignments(
    prisma,
    tenantId,
    caller.userId,
    { tenantWide: false, organizationIds: [organizationId] },
  );
  const target = { classSectionId: null, parentClassId, organizationId };
  if (
    !assignments.some((a) => assignmentMatchesTarget(a, target, subjectId))
  ) {
    throw new ForbiddenException(ASSESSMENT_NOT_TAUGHT);
  }
  return where;
}
