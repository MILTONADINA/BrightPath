import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  RightsCaseStatus,
  RightsStore,
  requesterAuthorityAllowed,
  rightsTransitionAllowed,
} from './rights-case-policy.helper';
import { buildErasurePlan } from './rights-fulfilment.helper';
import {
  PrivacyActor,
  auditPrivacy,
  caseScopeWhere,
  notFound,
  staleVersion,
} from './privacy-rights-scope.helper';
import {
  PrivacyAppealRightsCaseDto,
  PrivacyDecideRightsCaseDto,
  PrivacyVerifyRightsCaseDto,
} from './dto/privacy-rights-decision.dto';
import { RIGHTS_CASE_VIEW_SELECT } from './rights-case-view.select';
import { subjectBelongsToTenant } from './rights-subject.helper';

type Tx = Prisma.TransactionClient;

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
      const current = await this.load(tx, actor, caseId, dto.expected_version);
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
        return this.transition(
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
      const now = new Date();
      return this.transition(
        tx,
        actor,
        current,
        'IDENTITY_VERIFIED',
        {
          requester_authority: dto.requester_authority,
          requester_ref: dto.requester_ref ?? null,
          authority_evidence_ref: dto.authority_evidence_ref ?? null,
          subject_ref: dto.subject_ref,
          identity_verified_at: now,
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
      const current = await this.load(tx, actor, caseId, dto.expected_version);
      if (
        current.status !== 'IDENTITY_VERIFIED' &&
        current.status !== 'APPEALED'
      ) {
        throw invalidTransition();
      }
      const stores = this.plannedStores(current.case_type, dto);
      const fulfil = dto.decision !== 'DENIED' && stores.length > 0;
      const updated = await this.transition(
        tx,
        actor,
        current,
        fulfil ? 'FULFILLING' : 'DECIDED',
        {
          decision: dto.decision,
          decision_reason: dto.reason,
        },
        'privacy.rights_case.decided',
        'DECIDED',
      );
      if (fulfil) {
        for (const item of stores) {
          await tx.rights_work_items.upsert({
            where: { case_id_store: { case_id: caseId, store: item.store } },
            create: {
              tenant_id: actor.tenantId,
              case_id: caseId,
              store: item.store,
              state: item.state,
              lawful_exception_ref: item.lawfulExceptionRef,
            },
            update: {},
          });
        }
      }
      return updated;
    });
  }

  async appeal(
    actor: PrivacyActor,
    caseId: string,
    dto: PrivacyAppealRightsCaseDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const current = await this.load(tx, actor, caseId, dto.expected_version);
      return this.transition(
        tx,
        actor,
        current,
        'APPEALED',
        {
          appeal_reason: dto.reason,
        },
        'privacy.rights_case.appealed',
      );
    });
  }

  /** ERASURE always plans the whole store inventory (US-83.11). */
  private plannedStores(caseType: string, dto: PrivacyDecideRightsCaseDto) {
    if (caseType === 'ERASURE') {
      return buildErasurePlan(
        (dto.holds ?? []).map((h) => ({
          store: h.store as RightsStore,
          basisRef: h.basis_ref,
        })),
      );
    }
    return [...new Set(dto.stores ?? [])].map((store) => ({
      store: store as RightsStore,
      state: 'PENDING' as const,
      lawfulExceptionRef: null,
    }));
  }

  private async load(
    tx: Tx,
    actor: PrivacyActor,
    caseId: string,
    expected: number,
  ) {
    const row = await tx.rights_cases.findFirst({
      where: { id: caseId, ...caseScopeWhere(actor) },
      select: {
        id: true,
        status: true,
        case_type: true,
        version: true,
        organization_id: true,
      },
    });
    if (!row) throw notFound();
    if (row.version !== expected) throw staleVersion();
    return row;
  }

  /**
   * Compare-and-set transition. `via` lets an IDENTITY_VERIFIED case pass
   * through DECIDED to FULFILLING in one step when the plan has work items.
   */
  private async transition(
    tx: Tx,
    actor: PrivacyActor,
    current: { id: string; status: string; version: number },
    to: RightsCaseStatus,
    data: Prisma.rights_casesUpdateManyMutationInput,
    action: string,
    via?: RightsCaseStatus,
  ) {
    const from = current.status as RightsCaseStatus;
    const path = via && via !== to ? [via, to] : [to];
    let at = from;
    for (const step of path) {
      if (!rightsTransitionAllowed(at, step)) throw invalidTransition();
      at = step;
    }
    const res = await tx.rights_cases.updateMany({
      where: {
        id: current.id,
        tenant_id: actor.tenantId,
        version: current.version,
      },
      data: {
        ...data,
        status: to,
        version: { increment: 1 },
        updated_at: new Date(),
      },
    });
    if (res.count !== 1) throw staleVersion();
    await auditPrivacy(tx, actor, action, 'rights_case', current.id, {
      from,
      to,
    });
    return tx.rights_cases.findFirstOrThrow({
      where: { id: current.id, tenant_id: actor.tenantId },
      select: RIGHTS_CASE_VIEW_SELECT,
    });
  }
}

export function invalidTransition(): DomainException {
  return new DomainException(
    ErrorCode.RIGHTS_CASE_TRANSITION_INVALID,
    'The rights case cannot move to that state from its current state',
  );
}
