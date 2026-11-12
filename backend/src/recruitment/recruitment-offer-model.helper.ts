import { createHash } from 'crypto';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  compareDecimalStrings,
  CONVERSION_SIDE_EFFECTS,
  OFFER_STATES,
  type OfferState,
} from './recruitment-policy.helper';
import {
  intentDigest,
  type RequisitionActor,
} from './recruitment-requisition-model.helper';

/** Stored offer version (immutable terms; only state and decision columns move). */
export interface OfferRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  requisition_id: string;
  /** Legacy opaque staff reference; present only on rows written before application_id. */
  candidate_ref: string | null;
  application_id: string | null;
  version_no: number;
  supersedes_offer_id: string | null;
  compensation_min: Prisma.Decimal;
  compensation_max: Prisma.Decimal;
  currency: string;
  start_date: Date;
  terms_ref: string;
  terms_digest: string;
  state: string;
  decision_evidence_ref: string | null;
  decided_at: Date | null;
  issued_at: Date;
}

/** Stored conversion of an accepted offer into employment. */
export interface ConversionRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  offer_id: string;
  state: string;
  employment_id: string | null;
}

export const OFFER_STATE = {
  ISSUED: 'issued',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
  WITHDRAWN: 'withdrawn',
} as const;

/** The operations whose intents the offer intent table records (reconciled by intent_id). */
export const OFFER_INTENT_OPERATIONS = [
  'offer.issue',
  'offer.accept',
  'offer.reject',
  'offer.withdraw',
  'conversion.complete',
  'conversion.abandon',
] as const;

/** A stored state outside the known set is treated as `withdrawn`: it can never be accepted or converted (fail closed). */
export function offerStateOf(value: string): OfferState {
  return OFFER_STATES.find((state) => state === value) ?? 'withdrawn';
}

/**
 * FR-003: the version a new offer takes for an application. The first offer is
 * version 1. A new offer after a WITHDRAWN one is the next version and supersedes
 * it (the withdrawn version is retained, never edited). A live (issued or
 * accepted) or rejected offer admits no new offer.
 */
export function nextOfferVersion(
  latest: Pick<OfferRow, 'id' | 'state' | 'version_no'> | null,
): { versionNo: number; supersedesOfferId: string | null } | null {
  if (!latest) return { versionNo: 1, supersedesOfferId: null };
  if (offerStateOf(latest.state) !== 'withdrawn') return null;
  return { versionNo: latest.version_no + 1, supersedesOfferId: latest.id };
}

export const CONVERSION_STATE = {
  COMPLETED: 'completed',
  ABANDONED: 'abandoned',
} as const;

export interface OfferTerms {
  requisition_id: string;
  application_id: string;
  compensation_min: string;
  compensation_max: string;
  currency: string;
  start_date: string;
  terms_ref: string;
}

/** SHA-256 over the canonical (sorted-key) terms: the exact offer-terms version a candidate accepts. */
export function offerTermsDigest(terms: OfferTerms): string {
  const sorted = Object.keys(terms)
    .sort()
    .map((key) => [key, terms[key as keyof OfferTerms]]);
  return createHash('sha256').update(JSON.stringify(sorted)).digest('hex');
}

/** Refuses an offer whose minimum compensation exceeds its maximum (exact decimal comparison). */
export function assertOfferCompensationOrder(min: string, max: string): void {
  if (compareDecimalStrings(min, max) > 0) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'compensation_min must not exceed compensation_max',
    );
  }
}

/** Tenant- and school-scoped predicate for one offer; out of scope matches nothing (non-disclosing). */
export function scopedOfferWhere(
  actor: RequisitionActor,
  id: string,
): Prisma.recruitment_offersWhereInput {
  return {
    id,
    tenant_id: actor.tenantId,
    ...(actor.scope.tenantWide
      ? {}
      : { organization_id: { in: actor.scope.organizationIds } }),
  };
}

/** The intent digest for an offer or conversion operation (operation, target offer, semantic payload). */
export function offerIntentDigest(
  operation: string,
  offerId: string | null,
  payload: unknown,
): string {
  return intentDigest(operation, offerId, payload);
}

export function projectOffer(row: OfferRow) {
  return {
    id: row.id,
    requisition_id: row.requisition_id,
    application_id: row.application_id,
    version_no: row.version_no,
    supersedes_offer_id: row.supersedes_offer_id,
    compensation_min: row.compensation_min.toString(),
    compensation_max: row.compensation_max.toString(),
    currency: row.currency,
    start_date: row.start_date.toISOString().slice(0, 10),
    terms_ref: row.terms_ref,
    terms_digest: row.terms_digest,
    state: row.state,
    decision_evidence_ref: row.decision_evidence_ref,
    decided_at: row.decided_at?.toISOString() ?? null,
    issued_at: row.issued_at.toISOString(),
  };
}

export function projectConversion(row: ConversionRow) {
  return {
    offer_id: row.offer_id,
    state: row.state,
    employment_id: row.employment_id,
    // Conversion grants no access and creates no person, payee or account (FR-002).
    side_effects: CONVERSION_SIDE_EFFECTS,
  };
}
