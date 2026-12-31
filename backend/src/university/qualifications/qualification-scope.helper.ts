import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { lockApproverSchool } from '../../approver-grants/approver-grants-clock.helper';
import type { NamedApproverService } from '../../approver-grants/named-approver.service';
import { assertLeafSchool } from '../../auth/role-grants/role-grant-rules.helper';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import { departmentInSchool } from '../../institution-rules/academic-programme.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  conflict,
  QUALIFICATION_APPROVERS,
  type QualificationFamily,
  type QualificationScope,
} from './qualification-contract';

/** The verified session's person in its own leaf school. */
export interface QualificationActor {
  readonly tenantId: string;
  readonly organizationId: string;
  readonly userId: string;
}
export type QualificationApprovers = Pick<
  NamedApproverService,
  'isNamedApprover' | 'requireNamedApprover'
>;

export const scopeOf = (actor: QualificationActor): QualificationScope => ({
  tenant_id: actor.tenantId,
  organization_id: actor.organizationId,
});

/** Leaf school, school grant lock, then the stored nomination for the family. */
export async function requireQualificationApprover(
  tx: Prisma.TransactionClient,
  approvers: QualificationApprovers,
  actor: QualificationActor,
  family: QualificationFamily,
): Promise<void> {
  await assertLeafSchool(tx, actor.tenantId, actor.organizationId);
  await lockApproverSchool(tx, actor.tenantId, actor.organizationId);
  await approvers.requireNamedApprover(
    actor.organizationId,
    QUALIFICATION_APPROVERS[family],
    actor.userId,
    tx,
  );
}

/** The rows of academic_programs that are live in this school. */
export const liveProgrammes = (scope: QualificationScope) => ({
  tenant_id: scope.tenant_id,
  is_active: true,
  academic_departments: departmentInSchool({
    tenantId: scope.tenant_id,
    organizationId: scope.organization_id,
  }),
});

export async function requireProgramme(
  tx: Prisma.TransactionClient,
  scope: QualificationScope,
  programmeId: string,
): Promise<void> {
  const programme = await tx.academic_programs.findFirst({
    where: { ...liveProgrammes(scope), id: programmeId },
    select: { id: true },
  });
  if (!programme) {
    throw new NotFoundException({ code: 'QUALIFICATION_PROGRAMME_NOT_FOUND' });
  }
}

/** A duplicate, a serialization loss or a lock wait: nothing was written. */
export async function qualificationTransaction<T>(
  prisma: PrismaService,
  run: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  try {
    return await prisma.$transaction(run, {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      ['P2002', 'P2028', 'P2034'].includes(error.code)
    )
      conflict();
    throw error;
  }
}

export async function qualificationAudit(
  tx: Prisma.TransactionClient,
  actor: QualificationActor,
  id: string,
  event: string,
): Promise<void> {
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: actor.tenantId,
      school_id: actor.organizationId,
      user_id: actor.userId,
      action: `university.qualification.${event}`,
      resource_type: 'university_qualification',
      resource_id: id,
      status: 'success',
    },
  });
}
