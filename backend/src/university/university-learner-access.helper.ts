import {
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import type { TertiaryOfferingCapability } from '../common/capabilities/tertiary-offering.capabilities';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  type TertiaryCapabilityGrants,
  requireTertiaryCapability,
} from './university-capability-grants';

export interface LearnerAccess {
  actor: 'learner' | 'delegate';
  /** The learner the request is made for; for a learner this is their own record. */
  learnerId: string;
}

/**
 * Who may read or draft for one learner in one school. A learner (student role)
 * acts only for their own record; anyone else is an explicitly delegated actor
 * and needs the named capability for the school. Scope is checked first and no
 * learner data is read before authority is established.
 */
export async function resolveLearnerAccess(
  tx: Prisma.TransactionClient,
  grants: TertiaryCapabilityGrants,
  context: UniversityAuthorizationContext,
  input: { organization_id: string; student_id: string },
  delegateCapability: TertiaryOfferingCapability,
  code: string,
): Promise<LearnerAccess> {
  if (
    !scopeCoversOrganization(context.organizationScope, input.organization_id)
  ) {
    throw new ForbiddenException({
      code: 'LEARNER_ACCESS_SCHOOL_SCOPE_REFUSED',
      message: 'Your role is not scoped to this school',
    });
  }
  const leaf = {
    tenant_id: context.tenantId,
    organization_id: input.organization_id,
  };
  if (context.roleRows.some((r) => r.role === 'student')) {
    const self = await tx.students.findFirst({
      where: { ...leaf, profile_id: context.userId, deleted_at: null },
      select: { id: true },
    });
    if (self?.id !== input.student_id) {
      throw new ForbiddenException({
        code: 'LEARNER_ACCESS_WRONG_LEARNER',
        message: 'A learner may act only for themself',
      });
    }
    return { actor: 'learner', learnerId: self.id };
  }
  await requireTertiaryCapability(
    grants,
    context,
    delegateCapability,
    input.organization_id,
    code,
  );
  const student = await tx.students.findFirst({
    where: { ...leaf, id: input.student_id, deleted_at: null },
    select: { id: true },
  });
  if (!student) {
    throw new UnprocessableEntityException({
      code: 'LEARNER_NOT_FOUND',
      message: 'The learner is not defined in this school',
    });
  }
  return { actor: 'delegate', learnerId: student.id };
}

/** An active programme enrolment of the learner in a programme of this school. */
export async function membershipActive(
  tx: Prisma.TransactionClient,
  leaf: { tenant_id: string; organization_id: string },
  studentId: string,
  programmeKey: string,
): Promise<boolean> {
  const programmes = await tx.programs.findMany({
    where: { ...leaf, program_code: programmeKey },
    select: { id: true },
    // (tenant_id, program_code) is unique: at most one programme matches.
    take: 1,
  });
  if (programmes.length === 0) return false;
  const enrolment = await tx.student_program_enrollments.findFirst({
    where: {
      tenant_id: leaf.tenant_id,
      student_id: studentId,
      status: 'active',
      program_id: { in: programmes.map((p) => p.id) },
    },
    select: { id: true },
  });
  return enrolment !== null;
}
