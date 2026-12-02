import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertScopeCoversOrganization,
  requiredOrganizationRecordScopeWhere,
  type ActorOrganizationScope,
} from '../../common/organization-scope.helper';
import {
  grantSchools,
  schoolCapabilityGrants,
  type SchoolCapabilityClient,
} from '../../auth/role-grants/school-capability-grants.helper';

/**
 * Feature 96 batch scope (Data Ownership: "Batch scope", "Operator exclusion")
 * under OWNER-GRANT-001: only a principal holding a CURRENT school grant whose
 * catalogue role carries BP-LEARNER-ONBOARD-BATCH-001 may create, read,
 * commit, cancel or supersede a learner batch, and only at the granted leaf
 * schools. Authority comes from the role-grant store, never a user_roles
 * label; the platform operator holds no school grant (LB-06-F09), so it is
 * excluded by construction.
 */
export const LEARNER_BATCH_CAPABILITY = 'BP-LEARNER-ONBOARD-BATCH-001' as const;

export interface LearnerBatchActor {
  tenantId: string;
  actorId: string;
}

/** The actor's granted schools for the batch capability; none is a refusal. */
export async function learnerBatchGrantScope(
  prisma: SchoolCapabilityClient,
  actor: LearnerBatchActor,
  capability:
    | 'BP-LEARNER-ONBOARD-BATCH-001'
    | 'BP-ENROLMENT-BATCH-001' = LEARNER_BATCH_CAPABILITY,
): Promise<ActorOrganizationScope> {
  const grants = await schoolCapabilityGrants(prisma, {
    tenantId: actor.tenantId,
    principalId: actor.actorId,
    capabilities: [capability],
  });
  const organizationIds = grantSchools(grants);
  if (organizationIds.length === 0) {
    throw new ForbiddenException(
      'The capability for this operation is not granted.',
    );
  }
  return { tenantWide: false, organizationIds };
}

/** Re-checks the actor's current grant over `organizationId` (fail closed). */
export async function assertLearnerBatchAuthority(
  prisma: SchoolCapabilityClient,
  actor: LearnerBatchActor,
  organizationId: string,
): Promise<void> {
  const scope = await learnerBatchGrantScope(prisma, actor);
  assertScopeCoversOrganization(scope, organizationId, 'that school');
}

export type LearnerBatchRow = Prisma.learner_batchesGetPayload<object>;

type BatchReader = Pick<Prisma.TransactionClient, 'learner_batches'>;

/**
 * Load one batch by tenant + school scope + id. The actor's current school
 * granted schools are part of the WHERE (service_role bypasses RLS), so an unknown,
 * foreign-tenant or other-school id answers the same 404 shape and the route
 * cannot be used to probe other schools' batches.
 */
export async function loadScopedLearnerBatch(
  prisma: BatchReader & SchoolCapabilityClient,
  actor: LearnerBatchActor,
  batchId: string,
  operation: 'learner-onboard' | 'enrolment' = 'learner-onboard',
): Promise<LearnerBatchRow> {
  let scope: ActorOrganizationScope;
  try {
    scope = await learnerBatchGrantScope(
      prisma,
      actor,
      operation === 'enrolment'
        ? 'BP-ENROLMENT-BATCH-001'
        : LEARNER_BATCH_CAPABILITY,
    );
  } catch (error) {
    if (error instanceof ForbiddenException) throw batchNotFound();
    throw error;
  }
  const batch = await prisma.learner_batches.findFirst({
    where: {
      id: batchId,
      tenant_id: actor.tenantId,
      operation,
      ...requiredOrganizationRecordScopeWhere(scope),
    },
  });
  if (!batch) throw batchNotFound();
  return batch;
}

export function batchNotFound(): DomainException {
  return new DomainException(
    ErrorCode.ENROLMENT_BATCH_NOT_FOUND,
    'Learner batch not found',
  );
}
