import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { lockSchoolGrants } from '../../auth/role-grants/role-grant-rules.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { sameLmsId } from '../lms-canonical-id';
import {
  accessScope,
  assertDecision,
  assertReplay,
  unavailable,
  REFUSE_ACCESS_ADMISSION,
  type AccessActor,
  type AccessAdmissionPort,
  type DecisionInput,
} from './access-governance';
import { draftDigest } from './access-draft-check';
import {
  canonicalAccommodationDecision,
  canonicalDecision,
  canonicalGuardianDecision,
} from './access-inputs';
import {
  auditAccess,
  policyOperation,
  type PublishAccessPolicy,
} from './access-policy.service';
import {
  accommodationOperation,
  type AccommodationDecisionInput,
} from './accommodation-grant.service';
import {
  guardianOperation,
  type GuardianDecisionInput,
} from './guardian-grant.service';

/** The requester's ceremony: it stores a digest and confers nothing. */
export class LmsAccessDraftService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly admission: AccessAdmissionPort = REFUSE_ACCESS_ADMISSION,
  ) {}

  policy(actor: AccessActor, typed: PublishAccessPolicy) {
    return this.store(actor, policyOperation, canonicalDecision(typed));
  }

  guardian(actor: AccessActor, typed: GuardianDecisionInput) {
    return this.store(
      actor,
      guardianOperation,
      canonicalGuardianDecision(typed),
    );
  }

  accommodation(actor: AccessActor, typed: AccommodationDecisionInput) {
    return this.store(
      actor,
      accommodationOperation,
      canonicalAccommodationDecision(typed),
    );
  }

  private async store(
    actor: AccessActor,
    operation: string,
    input: DecisionInput,
  ) {
    assertDecision(input);
    if (!sameLmsId(actor.userId, input.requestedBy)) {
      throw new ForbiddenException({ code: 'LMS.ACCESS.DRAFTER_MISMATCH' });
    }
    const digest = draftDigest(actor, operation, input);
    return this.prisma.$transaction(
      async (tx) => {
        await lockSchoolGrants(tx, actor.tenantId, actor.organizationId);
        if (!(await this.admission.isAdmitted(actor, operation, tx)))
          unavailable('LMS.ACCESS.OPERATION_NOT_AVAILABLE');
        const key = {
          ...accessScope(actor),
          operation_id: operation,
          intent_id: input.intentId,
          drafter_id: input.requestedBy,
        };
        /** The version the decision would take if it is approved. */
        const version = input.baseVersion + 1;
        const prior = await tx.lms_access_decision_drafts.findFirst({
          where: key,
        });
        if (prior) {
          assertReplay(prior.request_digest, digest);
          return { id: prior.id, version };
        }
        const row = await tx.lms_access_decision_drafts.create({
          data: { ...key, version_no: version, request_digest: digest },
        });
        await auditAccess(tx, actor, `${operation}.draft`, row.id);
        return { id: row.id, version };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }
}
