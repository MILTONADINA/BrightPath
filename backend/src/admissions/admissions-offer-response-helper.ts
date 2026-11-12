import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { releaseOfferReservation } from './admissions-capacity-helper';
import { recordAdmissionFact } from './admissions-fact.helper';
import { RespondentAuthorityBasis } from './admissions-respondent-authority';
import {
  applicationStateConflict,
  CapacityOutcome,
  withdrawApplicationInTx,
} from './admissions-withdrawal-helper';
import {
  AdmissionsOfferResponseKind,
  AdmissionsRespondOfferDto,
} from './dto/respond-offer.dto';

export interface OfferResponseView {
  id: string;
  offer_id: string;
  application_id: string;
  response: string;
  offer_version: number;
  authority_basis: string;
  capacity_outcome: string;
  intent_id: string;
  created_at: Date;
}

export interface StoredOfferResponse extends OfferResponseView {
  organization_id: string;
  respondent_principal_id: string;
}

export function offerNotFound(): DomainException {
  return new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Offer not found.');
}

/**
 * The offer is no longer the current ISSUED, unexpired, unanswered version. The
 * details name only the state that won (never applicant data), so a client that
 * lost a race to expiry, supersession or another response sees the one outcome.
 */
export function offerNotCurrent(state: string | null): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_OFFER_NOT_CURRENT,
    'This offer is no longer open for a response.',
    { offer_state: state },
  );
}

export function offerStaleVersion(): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_OFFER_STALE_BASE,
    'The offer changed; reload the current version before responding.',
  );
}

/** Acceptance needs the place held for this offer; it never over-admits. */
export function capacityNotHeld(): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_OFFER_RESPONSE_CAPACITY_NOT_HELD,
    'No admission place is held for this offer.',
  );
}

export function toResponseView(row: StoredOfferResponse): OfferResponseView {
  return {
    id: row.id,
    offer_id: row.offer_id,
    application_id: row.application_id,
    response: row.response,
    offer_version: row.offer_version,
    authority_basis: row.authority_basis,
    capacity_outcome: row.capacity_outcome,
    intent_id: row.intent_id,
    created_at: row.created_at,
  };
}

/**
 * A replay returns the original response only for the same offer, school,
 * response, version and principal; anything else under the same intent is a
 * reused key (IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST).
 */
export function responseReplayOrConflict(
  row: StoredOfferResponse,
  offerId: string,
  dto: AdmissionsRespondOfferDto,
  principalId: string,
): OfferResponseView {
  const same =
    row.offer_id === offerId &&
    row.organization_id === dto.organization_id &&
    row.response === dto.response &&
    row.offer_version === dto.offer_version &&
    row.respondent_principal_id === principalId;
  if (!same) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      'This intent was already used for a different offer response.',
    );
  }
  return toResponseView(row);
}

export interface RespondInTxArgs {
  tenantId: string;
  organizationId: string;
  offerId: string;
  offerVersion: number;
  applicationId: string;
  applicationVersion: number;
  principalId: string;
  basis: RespondentAuthorityBasis;
  response: AdmissionsOfferResponseKind;
  intentId: string;
  now: Date;
}

/**
 * The response transition, inside the caller's transaction:
 * 1. compare-and-set the offer ISSUED -> response state on id, version and an
 *    unexpired server-clock instant; a concurrent expiry, supersession or other
 *    response leaves count 0 and the whole transition rolls back;
 * 2. settle capacity: an acceptance keeps the held reservation for the accepted
 *    offer (and refuses when none is held); a decline or withdrawal releases it
 *    exactly once through the RESERVED compare-and-set;
 * 3. move the application OFFERED -> ACCEPTED / DECLINED by compare-and-set, or
 *    record the one withdrawal (FR-009 row) for a WITHDRAWN response;
 * 4. append the response row with its audit and outbox fact.
 * No membership, enrolment, invoice, payment or guardian link is written.
 */
export async function respondInTx(
  tx: Prisma.TransactionClient,
  audit: AuditService,
  args: RespondInTxArgs,
): Promise<StoredOfferResponse> {
  const scope = {
    tenant_id: args.tenantId,
    organization_id: args.organizationId,
  };
  const moved = await tx.admission_offers.updateMany({
    where: {
      id: args.offerId,
      ...scope,
      offer_state: 'ISSUED',
      offer_version: args.offerVersion,
      expires_at: { gt: args.now },
    },
    data: { offer_state: args.response },
  });
  if (moved.count !== 1) throw offerNotCurrent(null);

  const capacityOutcome = await settleCapacity(tx, audit, args);

  if (args.response === 'WITHDRAWN') {
    await withdrawApplicationInTx(tx, audit, {
      tenantId: args.tenantId,
      organizationId: args.organizationId,
      applicationId: args.applicationId,
      applicationVersion: args.applicationVersion,
      fromState: 'OFFERED',
      principalId: args.principalId,
      basis: args.basis,
      intentId: args.intentId,
      offerId: args.offerId,
      capacityOutcome,
    });
  } else {
    const app = await tx.admission_applications.updateMany({
      where: {
        id: args.applicationId,
        ...scope,
        state: 'OFFERED',
        version: args.applicationVersion,
      },
      data: { state: args.response, version: { increment: 1 } },
    });
    if (app.count !== 1) {
      throw applicationStateConflict(
        'The application changed while the response was being recorded.',
      );
    }
  }

  const row = await tx.admission_offer_responses.create({
    data: {
      ...scope,
      offer_id: args.offerId,
      application_id: args.applicationId,
      response: args.response,
      respondent_principal_id: args.principalId,
      authority_basis: args.basis,
      offer_version: args.offerVersion,
      capacity_outcome: capacityOutcome,
      intent_id: args.intentId,
    },
  });
  await recordAdmissionFact(
    tx,
    audit,
    {
      tenantId: args.tenantId,
      userId: args.principalId,
      action: 'CREATE',
      resourceType: 'AdmissionOfferResponse',
      resourceId: row.id,
      schoolId: args.organizationId,
      changes: {
        response: args.response,
        offer_version: args.offerVersion,
        capacity_outcome: capacityOutcome,
      },
    },
    'ADMISSION_OFFER_RESPONSE_RECORDED',
  );
  return row as StoredOfferResponse;
}

async function settleCapacity(
  tx: Prisma.TransactionClient,
  audit: AuditService,
  args: RespondInTxArgs,
): Promise<CapacityOutcome> {
  if (args.response === 'ACCEPTED') {
    const held = await tx.admission_capacity_reservations.findFirst({
      where: {
        tenant_id: args.tenantId,
        organization_id: args.organizationId,
        offer_id: args.offerId,
        state: 'RESERVED',
      },
      select: { id: true },
    });
    if (!held) throw capacityNotHeld();
    return 'HELD_FOR_ACCEPTANCE';
  }
  const released = await releaseOfferReservation(
    tx,
    audit,
    {
      tenantId: args.tenantId,
      organizationId: args.organizationId,
      offerId: args.offerId,
      actorId: args.principalId,
    },
    'RELEASED',
    args.now,
  );
  return released ? 'RELEASED' : 'NONE';
}
