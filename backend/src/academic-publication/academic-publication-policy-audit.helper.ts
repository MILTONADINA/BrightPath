import type { Prisma } from '@prisma/client';
import { appendAuditFact } from '../audit/integrity/audit-fact-writer.helper';
import { userMutationFact } from '../audit/integrity/user-mutation-fact.helper';
import type { AcademicPolicyActor } from './academic-publication-policy-actor.helper';

export async function auditPolicy(
  db: Prisma.TransactionClient,
  actor: AcademicPolicyActor,
  id: string,
  action: string,
) {
  await db.audit_logs.create({
    data: {
      tenant_id: actor.tenantId,
      school_id: actor.organizationId,
      user_id: actor.actorId,
      action,
      resource_type: 'AcademicPublicationPolicy',
      resource_id: id,
      changes: { policy_id: id },
      status: 'success',
    },
  });
  // The chained fact, in the same transaction (feature 15 FR-003).
  await appendAuditFact(
    db,
    userMutationFact({
      tenantId: actor.tenantId,
      organizationId: actor.organizationId,
      operation: action,
      actorId: actor.actorId,
      targetRef: `academic_publication_policies:${id}`,
    }),
  );
}
