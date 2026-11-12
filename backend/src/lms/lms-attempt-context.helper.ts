import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LMS_ASSIGNMENT_PENDING_OMIT } from '../assignments/assignment-pending-schema.helper';
import { resolveAudienceVersion } from './lms-attempt-audience.helper';
import type { LmsModelAssignmentRow } from './lms-assignment-model-access.helper';

export type LmsPolicyRow =
  Prisma.lms_assignment_policy_versionsGetPayload<object>;

export interface LmsLearnerContext {
  tenantId: string;
  student: { id: string; organization_id: string };
  assignment: LmsModelAssignmentRow;
  policy: LmsPolicyRow;
  audienceVersion: string;
}

/** The caller's tenant and own learner record; both come from the verified principal. */
export async function loadLearner(
  prisma: PrismaService,
  userId: string,
): Promise<{
  tenantId: string;
  student: { id: string; organization_id: string };
}> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  const tenantId = profile?.tenant_id;
  if (!tenantId) {
    throw new BadRequestException('User is not associated with a tenant');
  }
  const student = await prisma.students.findFirst({
    where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
    select: { id: true, organization_id: true },
  });
  if (!student) throw new NotFoundException('No student record for the caller');
  return { tenantId, student };
}

/**
 * The learner's view of one assignment. A missing row, another tenant or school, a legacy
 * row, a draft or an assignment the learner's audience relationship does not cover all
 * answer 404: the learner never learns that a hidden assignment exists.
 */
export async function loadLearnerContext(
  prisma: PrismaService,
  userId: string,
  assignmentId: string,
): Promise<LmsLearnerContext> {
  const { tenantId, student } = await loadLearner(prisma, userId);
  const assignment = await prisma.lms_assignments.findFirst({
    where: { id: assignmentId, tenant_id: tenantId },
    omit: LMS_ASSIGNMENT_PENDING_OMIT,
  });
  if (
    !assignment ||
    assignment.anchor_kind === 'legacy' ||
    assignment.lifecycle_state !== 'published' ||
    assignment.policy_version === null
  ) {
    throw new NotFoundException('Assignment not found');
  }
  const audienceVersion = await resolveAudienceVersion(
    prisma,
    tenantId,
    student,
    assignment,
  );
  if (!audienceVersion) throw new NotFoundException('Assignment not found');
  const policy = await prisma.lms_assignment_policy_versions.findFirst({
    where: {
      tenant_id: tenantId,
      assignment_id: assignment.id,
      version: assignment.policy_version,
    },
  });
  if (!policy) throw new NotFoundException('Assignment not found');
  return { tenantId, student, assignment, policy, audienceVersion };
}
