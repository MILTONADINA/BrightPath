import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { AdmissionsDisplayState } from './dto/list-applications.query.dto';

export const ADMISSIONS_READ_DEFAULT_LIMIT = 25;
export const ADMISSIONS_READ_MAX_LIMIT = 100;
/** Offer versions returned as supersession history on one application. */
export const ADMISSIONS_OFFER_HISTORY_LIMIT = 20;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Read client: PrismaService or a transaction client. */
export type AdmissionsReadClient = Pick<
  PrismaService,
  | 'admission_applications'
  | 'admission_reviews'
  | 'admission_corrections'
  | 'admission_evidence_requests'
  | 'admission_evidence_items'
  | 'admission_evidence_verifications'
  | 'admission_offers'
  | 'admission_capacity_reservations'
  | 'admission_offer_responses'
  | 'admission_decisions'
>;

export interface AdmissionsApplicationSignals {
  review: {
    id: string;
    review_state: string;
    source_versions: Prisma.JsonValue;
    created_at: Date;
  } | null;
  correction: { correction_version: number; created_at: Date } | null;
  evidence: { created_at: Date } | null;
  offer: { id: string; offer_state: string; offer_version: number } | null;
  reservation: {
    id: string;
    offer_id: string;
    state: string;
    expires_at: Date;
    released_at: Date | null;
  } | null;
  response: {
    id: string;
    offer_id: string;
    offer_version: number;
    response: string;
    capacity_outcome: string;
    created_at: Date;
  } | null;
}

export function clampLimit(limit: number | undefined): number {
  return Math.min(
    limit ?? ADMISSIONS_READ_DEFAULT_LIMIT,
    ADMISSIONS_READ_MAX_LIMIT,
  );
}

/** 400 for a cursor that is not an id of this scope (LIVE_KEYSET). */
export function badCursor(): DomainException {
  return new DomainException(
    ErrorCode.VALIDATION_FIELD_INVALID,
    'Invalid pagination cursor',
    { field: 'cursor' },
  );
}

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

/** Key a list of rows by application id (rows are already one per application). */
function byApplication<T extends { application_id: string }>(
  rows: T[],
): Map<string, T> {
  return new Map(rows.map((row) => [row.application_id, row]));
}

/**
 * The newest review, correction, evidence request, offer, reservation and response
 * of each application on a page, in six bounded queries (one row per application
 * via `distinct`, so each returns at most `ids.length` rows). Every query
 * predicates tenant_id AND the school organization_id: Prisma runs as
 * service_role and bypasses RLS (FR-018, INV-TENANCY-001).
 */
export async function loadApplicationSignals(
  prisma: AdmissionsReadClient,
  tenantId: string,
  organizationId: string,
  ids: string[],
): Promise<Map<string, AdmissionsApplicationSignals>> {
  const result = new Map<string, AdmissionsApplicationSignals>();
  if (ids.length === 0) return result;
  const where = {
    tenant_id: tenantId,
    organization_id: organizationId,
    application_id: { in: ids },
  };
  const newest = [
    { application_id: 'asc' as const },
    { created_at: 'desc' as const },
    { id: 'desc' as const },
  ];
  const take = ids.length;
  const [reviews, corrections, evidence, offers, reservations, responses] =
    await Promise.all([
      prisma.admission_reviews.findMany({
        where,
        orderBy: newest,
        distinct: ['application_id'],
        take,
        select: {
          id: true,
          application_id: true,
          review_state: true,
          source_versions: true,
          created_at: true,
        },
      }),
      prisma.admission_corrections.findMany({
        where,
        distinct: ['application_id'],
        take,
        orderBy: [{ application_id: 'asc' }, { correction_version: 'desc' }],
        select: {
          application_id: true,
          correction_version: true,
          created_at: true,
        },
      }),
      prisma.admission_evidence_requests.findMany({
        where,
        orderBy: newest,
        distinct: ['application_id'],
        take,
        select: { application_id: true, created_at: true },
      }),
      prisma.admission_offers.findMany({
        where,
        distinct: ['application_id'],
        take,
        orderBy: [{ application_id: 'asc' }, { offer_version: 'desc' }],
        select: {
          id: true,
          application_id: true,
          offer_state: true,
          offer_version: true,
        },
      }),
      prisma.admission_capacity_reservations.findMany({
        where,
        orderBy: newest,
        distinct: ['application_id'],
        take,
        select: {
          id: true,
          application_id: true,
          offer_id: true,
          state: true,
          expires_at: true,
          released_at: true,
        },
      }),
      prisma.admission_offer_responses.findMany({
        where,
        orderBy: newest,
        distinct: ['application_id'],
        take,
        select: {
          id: true,
          application_id: true,
          offer_id: true,
          offer_version: true,
          response: true,
          capacity_outcome: true,
          created_at: true,
        },
      }),
    ]);
  const maps = {
    review: byApplication(reviews),
    correction: byApplication(corrections),
    evidence: byApplication(evidence),
    offer: byApplication(offers),
    reservation: byApplication(reservations),
    response: byApplication(responses),
  };
  for (const id of ids) {
    result.set(id, {
      review: strip(maps.review.get(id)),
      correction: strip(maps.correction.get(id)),
      evidence: strip(maps.evidence.get(id)),
      offer: strip(maps.offer.get(id)),
      reservation: strip(maps.reservation.get(id)),
      response: strip(maps.response.get(id)),
    });
  }
  return result;
}

/** Drop the join key so the read model never repeats it per sub-record. */
function strip<T extends { application_id: string }>(
  row: T | undefined,
): Omit<T, 'application_id'> | null {
  if (!row) return null;
  const { application_id: _drop, ...rest } = row;
  void _drop;
  return rest;
}

/**
 * FR-003 / US-04.2: true when evidence or a correction is newer than what the
 * latest review read. A numeric `correction_version` in the review's
 * source_versions is compared by version; otherwise recording time decides. A new
 * evidence request after the review also changes the evidence set. Null when no
 * review exists, so the banner never claims a review that never happened.
 */
export function evidenceChangedSinceReview(
  signals: AdmissionsApplicationSignals,
): boolean | null {
  const review = signals.review;
  if (!review) return null;
  const reviewedAt = review.created_at.getTime();
  const correction = signals.correction;
  if (correction) {
    const seen = numericKey(review.source_versions, 'correction_version');
    const newer =
      seen !== null
        ? correction.correction_version > seen
        : correction.created_at.getTime() > reviewedAt;
    if (newer) return true;
  }
  return (
    !!signals.evidence && signals.evidence.created_at.getTime() > reviewedAt
  );
}

function numericKey(value: Prisma.JsonValue, key: string): number | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const found = (value as Prisma.JsonObject)[key];
  return typeof found === 'number' && Number.isFinite(found) ? found : null;
}

/**
 * FR-005 / US-04.4: the derived display state. Every multi-step or inconsistent
 * combination (a reserved place with no confirmed response, an offer whose
 * response or reservation does not line up, an unknown state) reads as
 * PENDING_NOT_ADMITTED. No value means admitted or enrolled (FR-001).
 */
export function deriveDisplayState(
  state: string,
  signals: AdmissionsApplicationSignals,
): AdmissionsDisplayState {
  const { offer, reservation, response } = signals;
  switch (state) {
    case 'DRAFT':
    case 'SUBMITTED':
    case 'UNDER_REVIEW':
      return 'NOT_DECIDED';
    case 'DECIDED':
      return offer ? 'PENDING_NOT_ADMITTED' : 'DECIDED_NO_OFFER';
    case 'OFFERED':
      return offer?.offer_state === 'EXPIRED' &&
        reservation?.state !== 'RESERVED' &&
        !response
        ? 'OFFER_EXPIRED'
        : 'PENDING_NOT_ADMITTED';
    case 'ACCEPTED':
      return acceptanceIsConsistent(signals)
        ? 'OFFER_ACCEPTED_NOT_ENROLLED'
        : 'PENDING_NOT_ADMITTED';
    case 'DECLINED':
      return response?.response === 'DECLINED'
        ? 'DECLINED'
        : 'PENDING_NOT_ADMITTED';
    case 'WITHDRAWN':
      return 'WITHDRAWN';
    default:
      return 'PENDING_NOT_ADMITTED';
  }
}

/** Accepted response, accepted offer and a still-held reservation for that offer. */
function acceptanceIsConsistent(s: AdmissionsApplicationSignals): boolean {
  return (
    !!s.offer &&
    s.offer.offer_state === 'ACCEPTED' &&
    s.response?.response === 'ACCEPTED' &&
    s.response.offer_id === s.offer.id &&
    s.reservation?.offer_id === s.offer.id &&
    s.reservation.state === 'RESERVED'
  );
}

/** Dispositions where the attempt did not reach the intended contact. */
export const LEAD_DELIVERY_FAILURE_DISPOSITIONS: readonly string[] = [
  'NO_ANSWER',
  'PROVIDER_TIMEOUT',
  'WRONG_RECIPIENT',
];

/**
 * One keyset page of a lead's follow-up history (FR-015 lead inbox), oldest first,
 * with every attempt's truthful outcome and whether the contact ever opted out.
 * The lead must be retention-live in this tenant and school; otherwise the same
 * not-found as an unknown id. Every query predicates tenant_id AND organization_id.
 */
export async function listLeadFollowUps(
  prisma: Pick<PrismaService, 'admission_leads' | 'admission_lead_followups'>,
  tenantId: string,
  organizationId: string,
  leadId: string,
  query: { cursor?: string; limit?: number },
  notFound: () => Error,
) {
  const where = { tenant_id: tenantId, organization_id: organizationId };
  const lead = await prisma.admission_leads.findFirst({
    where: { ...where, id: leadId, retention_expires_at: { gt: new Date() } },
    select: { id: true },
  });
  if (!lead) throw notFound();
  const history = { ...where, lead_id: lead.id };
  if (query.cursor) {
    const known = isUuid(query.cursor)
      ? await prisma.admission_lead_followups.findFirst({
          where: { ...history, id: query.cursor },
          select: { id: true },
        })
      : null;
    if (!known) throw badCursor();
  }
  const limit = clampLimit(query.limit);
  const [rows, optOut] = await Promise.all([
    prisma.admission_lead_followups.findMany({
      where: history,
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      take: limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      select: {
        id: true,
        purpose: true,
        channel: true,
        disposition: true,
        assigned_owner_id: true,
        recorded_by: true,
        created_at: true,
      },
    }),
    prisma.admission_lead_followups.findFirst({
      where: { ...history, disposition: 'OPT_OUT' },
      select: { id: true },
    }),
  ]);
  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);
  return {
    data: page.map((row) => ({
      ...row,
      delivery_failed: LEAD_DELIVERY_FAILURE_DISPOSITIONS.includes(
        row.disposition,
      ),
    })),
    opted_out: !!optOut,
    meta: {
      limit,
      hasMore,
      nextCursor: hasMore ? (page.at(-1)?.id ?? null) : null,
    },
  };
}
