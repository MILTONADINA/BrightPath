import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  CounselingCreatePolicyDraftDto,
  PolicyVersionDto,
  PublishPolicyDraftDto,
} from './dto/policy.dto';
import { counselingAuditFact } from './counseling-audit-fact.helper';
import { COUNSELING_CAPABILITY } from './counseling-capability.service';

/** Digest of a draft's effect-defining content; a replay with other content conflicts. */
export function policyDraftDigest(dto: CounselingCreatePolicyDraftDto): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        dto.organization_id,
        dto.lawful_bases,
        dto.separation_of_duty_required,
      ]),
    )
    .digest('hex');
}

/** Digest of a publish request: the draft and the approval reference. */
export function policyPublishDigest(
  draftId: string,
  dto: PublishPolicyDraftDto,
): string {
  return createHash('sha256')
    .update(JSON.stringify([draftId, dto.approved_by_ref]))
    .digest('hex');
}

/** A draft the caller may not see or publish: the same 404 as a missing draft. */
export function policyDraftNotFound(): DomainException {
  return new DomainException(
    ErrorCode.COUNSELING_POLICY_DRAFT_NOT_FOUND,
    'Counseling policy draft not found.',
  );
}

/** A caller without the draft capability for the school (LB-08, FR-007). */
export function policyDraftForbidden(): DomainException {
  return new DomainException(
    ErrorCode.OPERATION_NOT_PERMITTED,
    'The counseling policy draft capability is required for this school.',
  );
}

export interface PolicyVersionRow {
  id: string;
  version: number;
  lawful_bases: string[];
  separation_of_duty_required: boolean;
  approved_by_ref: string | null;
}

export function toPolicyVersionDto(row: PolicyVersionRow): PolicyVersionDto {
  return {
    id: row.id,
    version: row.version,
    lawful_bases: row.lawful_bases,
    separation_of_duty_required: row.separation_of_duty_required,
    approved_by_ref: row.approved_by_ref ?? '',
  };
}

/**
 * The capability a policy operation or scope ran under (FR-008 purpose):
 * drafting needs counseling.policy.draft, publishing counseling.policy.publish.
 */
function policyPurpose(operationOrScope: string): string {
  return operationOrScope.startsWith('policy.draft')
    ? COUNSELING_CAPABILITY.POLICY_DRAFT
    : COUNSELING_CAPABILITY.POLICY_PUBLISH;
}

/** Denial audit: category, scope, purpose and operation; no policy values or ids. */
export function policyDenied(
  audit: AuditService,
  actor: { tenantId: string; actorId: string },
  operation: string,
): void {
  audit.log({
    tenantId: actor.tenantId,
    userId: actor.actorId,
    action: 'READ',
    resourceType: 'CounselingPolicy',
    changes: counselingAuditFact({
      category: 'policy',
      scope: 'policy_denied',
      purpose: policyPurpose(operation),
      operation: operation,
    }),
  });
}

/** Writes the in-transaction audit fact of a policy record (scope only). */
export function auditPolicyCreated(
  audit: AuditService,
  tx: Prisma.TransactionClient,
  actor: { tenantId: string; actorId: string },
  resourceType: string,
  scope: string,
): Promise<void> {
  return audit.logAwait(
    {
      tenantId: actor.tenantId,
      userId: actor.actorId,
      action: 'CREATE',
      resourceType,
      changes: counselingAuditFact({
        category: 'policy',
        scope,
        purpose: policyPurpose(scope),
      }),
    },
    { tx },
  );
}
