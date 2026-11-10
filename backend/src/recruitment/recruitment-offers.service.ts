import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import type { RequisitionActor } from './recruitment-requisition-model.helper';
import {
  assertOfferCompensationOrder,
  OFFER_STATE,
  offerTermsDigest,
  projectOffer,
} from './recruitment-offer-model.helper';
import { runOfferIntent } from './recruitment-offer-intent.helper';
import type { OfferRow } from './recruitment-offer-model.helper';
import {
  auditOfferRow,
  reloadOffer,
  requirePublishedRequisition,
  transitionOffer,
} from './recruitment-offer-state.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  AcceptRecruitmentOfferDto,
  IssueRecruitmentOfferDto,
  OfferIntentDto,
} from './recruitment-offer.dto';

/**
 * BPA-RECRUITMENT offers (features/feature-32-recruitment.md FR-003, FR-004).
 * Terms are immutable: an offer is issued once and only its state moves, from
 * `issued`, by compare-and-set. Each mutation is one transaction with its
 * durable intent and audit row.
 */
@Injectable()
export class RecruitmentOffersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async issue(actor: RequisitionActor, dto: IssueRecruitmentOfferDto) {
    const { intent_id, requisition_id, ...terms } = dto;
    assertOfferCompensationOrder(
      terms.compensation_min,
      terms.compensation_max,
    );
    const termsDigest = offerTermsDigest({ requisition_id, ...terms });
    const row = await runOfferIntent<OfferRow>(
      this.prisma,
      actor,
      {
        intentId: intent_id,
        operation: 'offer.issue',
        offerId: null,
        payload: { requisition_id, ...terms },
      },
      async (tx) => {
        const requisition = await requirePublishedRequisition(
          tx,
          actor,
          requisition_id,
        );
        const created = await tx.recruitment_offers.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: requisition.organization_id,
            requisition_id,
            candidate_ref: terms.candidate_ref,
            compensation_min: terms.compensation_min,
            compensation_max: terms.compensation_max,
            currency: terms.currency,
            start_date: new Date(terms.start_date),
            terms_ref: terms.terms_ref,
            terms_digest: termsDigest,
            issued_by_user_id: actor.userId,
          },
        });
        await auditOfferRow(
          this.audit,
          tx,
          actor,
          'recruitment_offer',
          'CREATE',
          created.id,
        );
        return {
          offerId: created.id,
          organizationId: created.organization_id,
          result: created,
        };
      },
      (db, offerId) => reloadOffer(db, actor, offerId),
    );
    return projectOffer(row);
  }

  /** Candidate acceptance over the exact terms version; refused when the terms digest is stale. */
  async accept(
    actor: RequisitionActor,
    id: string,
    dto: AcceptRecruitmentOfferDto,
  ) {
    const { intent_id, terms_digest, acceptance_evidence_ref } = dto;
    const row = await this.decide(
      actor,
      id,
      intent_id,
      'offer.accept',
      { terms_digest, acceptance_evidence_ref },
      OFFER_STATE.ACCEPTED,
      acceptance_evidence_ref,
      terms_digest,
    );
    return projectOffer(row);
  }

  async reject(actor: RequisitionActor, id: string, dto: OfferIntentDto) {
    const row = await this.decide(
      actor,
      id,
      dto.intent_id,
      'offer.reject',
      {},
      OFFER_STATE.REJECTED,
      null,
    );
    return projectOffer(row);
  }

  async withdraw(actor: RequisitionActor, id: string, dto: OfferIntentDto) {
    const row = await this.decide(
      actor,
      id,
      dto.intent_id,
      'offer.withdraw',
      {},
      OFFER_STATE.WITHDRAWN,
      null,
    );
    return projectOffer(row);
  }

  /** One state move from `issued`, idempotent by intent and audited in the same transaction. */
  private decide(
    actor: RequisitionActor,
    id: string,
    intentId: string,
    operation: string,
    payload: Record<string, unknown>,
    nextState: string,
    evidenceRef: string | null,
    expectedDigest?: string,
  ) {
    return runOfferIntent<OfferRow>(
      this.prisma,
      actor,
      { intentId, operation, offerId: id, payload },
      async (tx) => {
        const offer = await reloadOffer(tx, actor, id);
        if (offer.state !== OFFER_STATE.ISSUED) {
          throw new DomainException(
            ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT,
            'The offer was already decided',
          );
        }
        if (
          expectedDigest !== undefined &&
          offer.terms_digest !== expectedDigest
        ) {
          throw new DomainException(
            ErrorCode.RECRUITMENT_OFFER_TERMS_MISMATCH,
            'The accepted terms are not the current offer version',
          );
        }
        const moved = await transitionOffer(
          tx,
          actor,
          offer,
          nextState,
          evidenceRef,
        );
        await auditOfferRow(
          this.audit,
          tx,
          actor,
          'recruitment_offer',
          'UPDATE',
          id,
        );
        return {
          offerId: id,
          organizationId: offer.organization_id,
          result: moved,
        };
      },
      (db, offerId) => reloadOffer(db, actor, offerId),
    );
  }
}
