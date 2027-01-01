import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { RequisitionActor } from './recruitment-requisition-model.helper';
import {
  offerIntentDigest,
  projectOffer,
  type OfferRow,
} from './recruitment-offer-model.helper';
import {
  runOfferIntent,
  type OfferDb,
} from './recruitment-offer-intent.helper';
import { auditOfferRow, reloadOffer } from './recruitment-offer-state.helper';
import {
  applyDeliveryResult,
  type OfferState,
} from './recruitment-policy.helper';
import type { RecordOfferDeliveryDto } from './recruitment-delivery.dto';

/** The one immutable terms version an offer carries (FR-003: a re-offer is a new offer). */
const OFFER_TERMS_VERSION = 1;

export const OFFER_DELIVER_OPERATION = 'offer.deliver';

interface DeliveryRecord {
  id: string;
  channel: string;
  state: string;
  receipt_id: string | null;
  recorded_at: Date;
}

interface DeliveryWrite {
  offer: OfferRow;
  delivery: DeliveryRecord;
}

/**
 * BPA-RECRUITMENT notification outcome for an issued offer (FR-004). The result
 * is recorded in its own row: the offer state, terms and accepted version are
 * returned unchanged, and `delivered` is claimed only with a provider receipt.
 * The write, its intent row and its audit row commit together; a retry with the
 * same intent replays the same delivery.
 */
@Injectable()
export class RecruitmentDeliveriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async record(
    actor: RequisitionActor,
    offerId: string,
    dto: RecordOfferDeliveryDto,
  ) {
    const receiptId = dto.receipt_id ?? null;
    const payload = {
      channel: dto.channel,
      accepted: dto.accepted,
      receipt_id: receiptId,
    };
    const digest = offerIntentDigest(OFFER_DELIVER_OPERATION, offerId, payload);
    const result = await runOfferIntent<DeliveryWrite>(
      this.prisma,
      actor,
      {
        intentId: dto.intent_id,
        operation: OFFER_DELIVER_OPERATION,
        offerId,
        payload,
        capability: 'recruitment.offer.issue',
      },
      async (tx, authorize) => {
        await authorize(
          (await reloadOffer(tx, actor, offerId)).organization_id,
        );
        const offer = await reloadOffer(tx, actor, offerId);
        const outcome = applyDeliveryResult(
          {
            state: offer.state as OfferState,
            version: OFFER_TERMS_VERSION,
            termsDigest: offer.terms_digest,
          },
          { accepted: dto.accepted, receiptId },
        );
        const delivery = await tx.recruitment_offer_deliveries.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: offer.organization_id,
            offer_id: offer.id,
            channel: dto.channel,
            state: outcome.delivery,
            receipt_id: receiptId,
            intent_id: dto.intent_id,
            digest,
          },
        });
        await auditOfferRow(
          this.audit,
          tx,
          actor,
          'recruitment_offer_delivery',
          'CREATE',
          delivery.id,
        );
        return {
          offerId: offer.id,
          organizationId: offer.organization_id,
          result: { offer, delivery },
        };
      },
      (db: OfferDb, id: string) => this.replay(db, actor, id, dto.intent_id),
    );
    return {
      offer: projectOffer(result.offer),
      delivery: projectDelivery(result.delivery),
    };
  }

  private async replay(
    db: OfferDb,
    actor: RequisitionActor,
    offerId: string,
    intentId: string,
  ): Promise<DeliveryWrite> {
    const offer = await reloadOffer(db, actor, offerId);
    const delivery = await db.recruitment_offer_deliveries.findFirst({
      where: { tenant_id: actor.tenantId, intent_id: intentId },
    });
    if (!delivery) {
      throw new DomainException(
        ErrorCode.RECRUITMENT_INTENT_CONFLICT,
        'The delivery intent has no recorded delivery',
      );
    }
    return { offer, delivery };
  }
}

function projectDelivery(row: DeliveryRecord) {
  return {
    id: row.id,
    channel: row.channel,
    state: row.state,
    receipt_id: row.receipt_id,
    recorded_at: row.recorded_at.toISOString(),
  };
}
