export const QUEUE_DUTIES = [
  'tertiary.application.review',
  'tertiary.enrolment.create',
];
export const OFFER_DUTIES = [...QUEUE_DUTIES, 'tertiary.offer.respond'];
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { AppRole } from '../auth/app-roles';
import {
  rolesForTertiaryCapability,
  type TertiaryCapability,
} from '../common/capabilities/tertiary-admission-progression.capabilities';
import type {
  TertiaryAdmissionCaseListQueryDto,
  TertiaryOfferVersionView,
  TertiaryWaitlistOfferView,
  TertiaryWaitlistPositionItemView,
} from './dto/tertiary-admission-read.dto';
import { reviewerConflict } from './tertiary-admission-rules.helper';
import {
  scopeWhere,
  tertiaryNotFound,
  type TertiaryCtx,
} from './tertiary-scope.helper';

/**
 * Read-side helpers of the admissions lane (feature 84): selects, the queue
 * predicate, row-to-view mappers and the small scoped reads the service
 * composes. No clock; every query carries tenant + school leaf + resource.
 */

/**
 * A read is granted only to holders of the capabilities that already operate
 * on that exact resource (no new capability; OWNER-GRANT-001 undecided). An
 * unknown capability contributes no role, so the result stays deny-by-default.
 */
export function admissionReadRoles(
  ...capabilities: TertiaryCapability[]
): AppRole[] {
  return [...new Set(capabilities.flatMap(rolesForTertiaryCapability))];
}

/** Admission cases: recorded by submitters, decided by reviewers. */
export const CASE_QUEUE_READ_ROLES = admissionReadRoles(
  'tertiary.application.submit',
  'tertiary.application.review',
);
/** Offers: issued by reviewers, answered (recorded) by the offer-response grant. */
export const OFFER_READ_ROLES = admissionReadRoles(
  'tertiary.application.review',
  'tertiary.offer.respond',
);
/** Waitlist positions: the waitlist operation's own grant only (staff only). */
export const WAITLIST_READ_ROLES = admissionReadRoles(
  'tertiary.waitlist.manage',
);
/** Admission number: the enrolment grant that allocates it. */
export const IDENTIFIER_READ_ROLES = admissionReadRoles(
  'tertiary.enrolment.create',
);

/** Upper bounds of a history read behind one screen. */
export const OFFER_HISTORY_MAX = 50;
export const CASE_WAITLIST_MAX = 20;
export const OFFERING_FACET_MAX = 100;

export const QUEUE_CASE_SELECT = {
  id: true,
  offering_id: true,
  applicant_ref: true,
  applicant_user_id: true,
  declared_conflict_user_ids: true,
  status: true,
  version: true,
  evidence_status: true,
  created_at: true,
} as const;

export const OFFER_DECISION_SELECT = {
  id: true,
  base_version: true,
  notice_ref: true,
  appeal_until: true,
  offer_expires_at: true,
  created_at: true,
} as const;

export const WAITLIST_POSITION_SELECT = {
  id: true,
  offering_id: true,
  case_id: true,
  priority_rank: true,
  policy_version_id: true,
  state: true,
} as const;

export const WAITLIST_OFFER_SELECT = {
  id: true,
  position_id: true,
  state: true,
  expires_at: true,
  response_history: true,
  created_at: true,
} as const;

/**
 * Queue predicate: tenant + school leaf always, then the optional filters.
 * The conflict filter is evaluated against the CALLER; a NULL applicant
 * principal is "not the caller", never a wildcard.
 */
export function caseQueueWhere(
  ctx: TertiaryCtx,
  query: TertiaryAdmissionCaseListQueryDto,
): Prisma.tertiary_admission_casesWhereInput {
  const conflictedOn: Prisma.tertiary_admission_casesWhereInput = {
    OR: [
      { applicant_user_id: ctx.actorId },
      { declared_conflict_user_ids: { has: ctx.actorId } },
    ],
  };
  const notConflicted: Prisma.tertiary_admission_casesWhereInput = {
    AND: [
      {
        OR: [
          { applicant_user_id: null },
          { applicant_user_id: { not: ctx.actorId } },
        ],
      },
      { NOT: { declared_conflict_user_ids: { has: ctx.actorId } } },
    ],
  };
  return {
    ...scopeWhere(ctx),
    ...(query.offering_id ? { offering_id: query.offering_id } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.conflicted === 'true' ? conflictedOn : {}),
    ...(query.conflicted === 'false' ? notConflicted : {}),
  };
}

type QueueCaseRow = {
  id: string;
  offering_id: string;
  applicant_ref: string;
  applicant_user_id: string | null;
  declared_conflict_user_ids: string[];
  status: string;
  version: number;
  evidence_status: string;
  created_at: Date;
};

/** Staff queue row: the conflict list and applicant principal never leave the server. */
export function caseQueueItem(
  row: QueueCaseRow,
  actorId: string,
  offering: { programme_ref: string; title: string } | undefined,
  enrolmentId: string | undefined,
) {
  return {
    id: row.id,
    offering_id: row.offering_id,
    programme_ref: offering?.programme_ref ?? null,
    programme_title: offering?.title ?? null,
    applicant_ref: row.applicant_ref,
    status: row.status,
    version: row.version,
    evidence_status: row.evidence_status,
    reviewer_conflicted: reviewerConflict(row, actorId) !== null,
    enrolment_id: enrolmentId ?? null,
    submitted_at: row.created_at.toISOString(),
  };
}

export function offerVersionView(row: {
  id: string;
  base_version: number;
  notice_ref: string;
  appeal_until: Date;
  offer_expires_at: Date | null;
  created_at: Date;
}): TertiaryOfferVersionView {
  return {
    decision_id: row.id,
    offer_version: row.base_version,
    notice_ref: row.notice_ref,
    appeal_until: row.appeal_until.toISOString(),
    offer_expires_at: row.offer_expires_at?.toISOString() ?? null,
    decided_at: row.created_at.toISOString(),
  };
}

/** Same rule the response service applies: at or after expiry is expired. */
export function offerExpired(expiresAt: Date | null, now: Date): boolean {
  return expiresAt !== null && now.getTime() >= expiresAt.getTime();
}

type HistoryEvent = { event: string; at: string };

function isHistoryEvent(value: unknown): value is HistoryEvent {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { event?: unknown }).event === 'string' &&
    typeof (value as { at?: unknown }).at === 'string'
  );
}

/** Response history as stored; only `event` and `at` are projected (no intent ids). */
export function waitlistHistory(stored: unknown): HistoryEvent[] {
  return Array.isArray(stored)
    ? stored
        .filter(isHistoryEvent)
        .map((item) => ({ event: item.event, at: item.at }))
    : [];
}

export function waitlistOfferView(row: {
  id: string;
  state: string;
  expires_at: Date;
  response_history: unknown;
}): TertiaryWaitlistOfferView {
  return {
    id: row.id,
    state: row.state,
    expires_at: row.expires_at.toISOString(),
    response_history: waitlistHistory(row.response_history),
  };
}

type PositionRow = {
  id: string;
  offering_id: string;
  case_id: string;
  priority_rank: number;
  policy_version_id: string;
  state: string;
};
type OfferRow = Parameters<typeof waitlistOfferView>[0] & {
  position_id: string;
  created_at: Date;
};

/** Latest waitlist offer per position (offers are read newest first). */
export function latestOfferByPosition(
  offers: readonly OfferRow[],
): Map<string, OfferRow> {
  const latest = new Map<string, OfferRow>();
  for (const offer of offers) {
    const seen = latest.get(offer.position_id);
    if (!seen || offer.created_at.getTime() > seen.created_at.getTime()) {
      latest.set(offer.position_id, offer);
    }
  }
  return latest;
}

export function waitlistPositionView(
  row: PositionRow,
  latest: OfferRow | undefined,
): TertiaryWaitlistPositionItemView {
  return {
    id: row.id,
    offering_id: row.offering_id,
    case_id: row.case_id,
    priority_rank: row.priority_rank,
    policy_version_id: row.policy_version_id,
    state: row.state,
    latest_offer: latest ? waitlistOfferView(latest) : null,
  };
}

type ReadDb = Pick<
  PrismaService,
  | 'tertiary_admission_cases'
  | 'tertiary_admission_waitlist_offers'
  | 'tertiary_enrolments'
  | 'tertiary_admission_identifiers'
>;

/** Tenant + school + id; a foreign case is indistinguishable from a missing one. */
export async function loadQueueCase(db: ReadDb, ctx: TertiaryCtx, id: string) {
  const row = await db.tertiary_admission_cases.findFirst({
    where: { id, ...scopeWhere(ctx) },
    select: {
      id: true,
      status: true,
      applicant_ref: true,
      applicant_user_id: true,
    },
  });
  if (!row) throw tertiaryNotFound('Application');
  return row;
}

/** Positions joined to their latest waitlist offer (bounded: 5 offers per position). */
export async function withWaitlistOffers(
  db: ReadDb,
  ctx: TertiaryCtx,
  positions: PositionRow[],
): Promise<TertiaryWaitlistPositionItemView[]> {
  if (positions.length === 0) return [];
  const offers = await db.tertiary_admission_waitlist_offers.findMany({
    where: {
      ...scopeWhere(ctx),
      position_id: { in: positions.map((p) => p.id) },
    },
    select: WAITLIST_OFFER_SELECT,
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take: positions.length * 5,
  });
  const latest = latestOfferByPosition(offers);
  return positions.map((p) => waitlistPositionView(p, latest.get(p.id)));
}

/** Read-only admission number of a scoped enrolment; null fields until allocated. */
export async function readAdmissionIdentifier(
  db: ReadDb,
  ctx: TertiaryCtx,
  enrolmentId: string,
) {
  const enrolment = await db.tertiary_enrolments.findFirst({
    where: { id: enrolmentId, ...scopeWhere(ctx) },
    select: { id: true },
  });
  if (!enrolment) throw tertiaryNotFound('Enrolment');
  const identifier = await db.tertiary_admission_identifiers.findFirst({
    where: { ...scopeWhere(ctx), enrolment_id: enrolment.id },
    select: {
      admission_number: true,
      format_version: true,
      allocated_at: true,
    },
  });
  return {
    enrolment_id: enrolment.id,
    admission_number: identifier?.admission_number ?? null,
    format_version: identifier?.format_version ?? null,
    allocated_at: identifier?.allocated_at.toISOString() ?? null,
  };
}
