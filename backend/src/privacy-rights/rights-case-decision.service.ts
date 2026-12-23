import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requesterAuthorityAllowed } from './rights-case-policy.helper';
import { PrivacyActor } from './privacy-rights-scope.helper';
import {
  PrivacyAppealRightsCaseDto,
  PrivacyDecideRightsCaseDto,
  PrivacyVerifyRightsCaseDto,
} from './dto/privacy-rights-decision.dto';
import { subjectBelongsToTenant } from './rights-subject.helper';
import {
  invalidTransition,
  loadVersionedCase,
  planRightsWorkItems,
  transitionRightsCase,
  writePlannedWorkItems,
} from './rights-case-transition-helper';
import { registerHoldBasis } from './rights-case-legal-hold.helper';

/** Kept for existing importers; the implementation lives in the helper. */
export { invalidTransition } from './rights-case-transition-helper';

/**
 * Feature 83 FR-012 / FR-013 / US-83.8 / US-83.11: identity verification,
 * decision (with the per-store work-item plan) and appeal. Every transition
 * is a compare-and-set on `version` with its audit row in the same
 * transaction. An unrelated or unverifiable requester is decided DENIED with
 * the non-disclosing code; nothing about the subject is returned.
 */
@Injectable()
export class RightsCaseDecisionService {
  constructor(private readonly prisma: PrismaService) {}

  async verifyIdentity(
    actor: PrivacyActor,
    caseId: string,
    dto: PrivacyVerifyRightsCaseDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const current = await loadVersionedCase(
        tx,
        actor,
        caseId,
        dto.expected_version,
      );
      const authority = requesterAuthorityAllowed(
        dto.requester_authority,
        dto.authority_evidence_ref ?? null,
      );
      const subjectOk =
        authority.allowed &&
        (await subjectBelongsToTenant(
          tx,
          actor.tenantId,
          dto.subject_ref,
          current.organization_id,
        ));
      if (!subjectOk) {
        return transitionRightsCase(
          tx,
          actor,
          current,
          'DECIDED',
          {
            requester_authority: dto.requester_authority,
            decision: 'DENIED',
            decision_reason: 'RIGHTS.SUBJECT.UNRESOLVED',
          },
          'privacy.rights_case.denied_unresolved',
        );
      }
      return transitionRightsCase(
        tx,
        actor,
        current,
        'IDENTITY_VERIFIED',
        {
          requester_authority: dto.requester_authority,
          requester_ref: dto.requester_ref ?? null,
          authority_evidence_ref: dto.authority_evidence_ref ?? null,
          subject_ref: dto.subject_ref,
          identity_verified_at: new Date(),
        },
        'privacy.rights_case.identity_verified',
      );
    });
  }

  async decide(
    actor: PrivacyActor,
    caseId: string,
    dto: PrivacyDecideRightsCaseDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const current = await loadVersionedCase(
        tx,
        actor,
        caseId,
        dto.expected_version,
      );
      if (
        current.status !== 'IDENTITY_VERIFIED' &&
        current.status !== 'APPEALED'
      ) {
        throw invalidTransition();
      }
      const registerBasis = await registerHoldBasis(
        tx,
        {
          tenantId: actor.tenantId,
          organizationId: current.organization_id,
          subjectRef: current.subject_ref,
        },
        new Date(),
      );
      const stores = planRightsWorkItems(current.case_type, dto, registerBasis);
      const fulfil = dto.decision !== 'DENIED' && stores.length > 0;
      const updated = await transitionRightsCase(
        tx,
        actor,
        current,
        fulfil ? 'FULFILLING' : 'DECIDED',
        { decision: dto.decision, decision_reason: dto.reason },
        'privacy.rights_case.decided',
        'DECIDED',
      );
      if (fulfil) await writePlannedWorkItems(tx, actor, caseId, stores);
      return updated;
    });
  }

  async appeal(
    actor: PrivacyActor,
    caseId: string,
    dto: PrivacyAppealRightsCaseDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const current = await loadVersionedCase(
        tx,
        actor,
        caseId,
        dto.expected_version,
      );
      return transitionRightsCase(
        tx,
        actor,
        current,
        'APPEALED',
        { appeal_reason: dto.reason },
        'privacy.rights_case.appealed',
      );
    });
  }
}
