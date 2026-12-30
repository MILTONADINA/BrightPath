import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { AuditService } from '../audit/audit.service';
import type { Prisma } from '@prisma/client';
import { APPLICATION_STATUS } from './recruitment-application-model.helper';
import { reloadApplication } from './recruitment-application-write.helper';
import { RECRUITMENT_REFUSAL } from './recruitment-policy.helper';
import { recruitmentRefusal } from './recruitment-refusal.helper';
import {
  scopedRequisitionWhere,
  type RequisitionActor,
} from './recruitment-requisition-model.helper';
import {
  OFFER_STATE,
  scopedOfferWhere,
  type ConversionRow,
  type OfferRow,
} from './recruitment-offer-model.helper';
import type { OfferDb } from './recruitment-offer-intent.helper';

/** Tenant- and school-scoped reload; out of scope or missing answers 404 without disclosure. */
export async function reloadOffer(
  db: OfferDb,
  actor: RequisitionActor,
  id: string,
): Promise<OfferRow> {
  const row = await db.recruitment_offers.findFirst({
    where: scopedOfferWhere(actor, id),
  });
  if (!row) {
    throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Offer not found');
  }
  return row;
}

/** The conversion of one offer, read under the actor's scope (null before the first conversion step). */
export async function findConversion(
  db: OfferDb,
  actor: RequisitionActor,
  offer: Pick<OfferRow, 'id' | 'organization_id'>,
): Promise<ConversionRow | null> {
  return db.recruitment_employment_conversions.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: offer.organization_id,
      offer_id: offer.id,
    },
  });
}

/** An offer may only be made under a PUBLISHED requisition of the actor's tenant and school. */
export async function requirePublishedRequisition(
  db: OfferDb,
  actor: RequisitionActor,
  requisitionId: string,
): Promise<{ organization_id: string }> {
  const row = await db.recruitment_requisitions.findFirst({
    where: scopedRequisitionWhere(actor, requisitionId),
    select: { organization_id: true, status: true },
  });
  if (!row) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Requisition not found',
    );
  }
  if (row.status !== 'published') {
    throw new DomainException(
      ErrorCode.RECRUITMENT_REQUISITION_NOT_PUBLISHED,
      'The requisition is not published',
    );
  }
  return row;
}

/**
 * Feature 32: processing stops once the applicant withdraws. Read inside the
 * caller's transaction, under the actor's tenant and school.
 */
export async function assertApplicationNotWithdrawn(
  tx: Prisma.TransactionClient,
  actor: RequisitionActor,
  applicationId: string | null,
): Promise<void> {
  // An offer recorded without an application has no withdrawal to read.
  if (applicationId === null) return;
  const application = await reloadApplication(tx, actor, applicationId);
  if (application.status === APPLICATION_STATUS.WITHDRAWN) {
    throw recruitmentRefusal({
      ok: false,
      reason: RECRUITMENT_REFUSAL.APPLICATION_WITHDRAWN,
    });
  }
}

/**
 * Moves an offer out of `issued` by compare-and-set: the update applies only
 * while the stored state is still `issued`, so a race among accept, reject and
 * withdraw leaves exactly one outcome and the loser is refused.
 */
export async function transitionOffer(
  db: OfferDb,
  actor: RequisitionActor,
  offer: OfferRow,
  nextState: string,
  evidenceRef: string | null,
): Promise<OfferRow> {
  const moved = await db.recruitment_offers.updateMany({
    where: {
      id: offer.id,
      tenant_id: actor.tenantId,
      organization_id: offer.organization_id,
      state: OFFER_STATE.ISSUED,
    },
    data: {
      state: nextState,
      decision_evidence_ref: evidenceRef,
      decided_at: new Date(),
      decided_by_user_id: actor.userId,
    },
  });
  if (moved.count !== 1) {
    throw new DomainException(
      ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT,
      'The offer was already decided',
    );
  }
  return reloadOffer(db, actor, offer.id);
}

/** Attributable audit row, written inside the transaction that changed the official record. */
export function auditOfferRow(
  audit: AuditService,
  tx: Prisma.TransactionClient,
  actor: RequisitionActor,
  resourceType:
    | 'recruitment_offer'
    | 'recruitment_employment_conversion'
    | 'recruitment_offer_delivery',
  action: 'CREATE' | 'UPDATE',
  resourceId: string,
) {
  return audit.logAwait(
    {
      tenantId: actor.tenantId,
      userId: actor.userId,
      action,
      resourceType,
      resourceId,
    },
    { tx },
  );
}
