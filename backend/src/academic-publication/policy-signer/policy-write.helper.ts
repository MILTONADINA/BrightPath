import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../../common/errors';
import { appendAuditFact } from '../../audit/integrity/audit-fact-writer.helper';
import { userMutationFact } from '../../audit/integrity/user-mutation-fact.helper';
import type { AcademicPolicyActor } from '../academic-publication-policy-actor.helper';
import type { AcademicPublicationPolicyDraftDto } from '../dto/academic-publication-policy.dto';

type Db = Prisma.TransactionClient;

export function policyScope(actor: AcademicPolicyActor) {
  return { tenant_id: actor.tenantId, organization_id: actor.organizationId };
}

export function assertV1(values: AcademicPublicationPolicyDraftDto): void {
  if (
    values.moderation_required ||
    values.appeal_enabled ||
    values.appeal_window_days !== null ||
    values.appeal_evidence_minimum !== null
  ) {
    throw new DomainException(
      ErrorCode.ACADEMIC_POLICY_STAGE_UNAVAILABLE_V1,
      'Moderation and appeal are unavailable in v1 (D3, O-7)',
    );
  }
}

export function policyConflict(): DomainException {
  return new DomainException(
    ErrorCode.ACADEMIC_POLICY_CONFLICT,
    'The policy changed or is already signed or superseded; reload before retrying',
  );
}

export async function auditPolicy(
  db: Db,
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
