import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CONDUCT_SAFETY_AUTHORITY_CAPABILITY } from '../../common/capabilities/conduct-due-process.capabilities';
import {
  DerivedMeasureState,
  MeasureReviewFact,
  deriveMeasureState,
} from './conduct-measure-review.policy';
import {
  MeasureRow,
  ProtectiveMeasureView,
  toReviewedMeasureView,
} from './conduct-protective-measure-view.helper';

/**
 * FR-002 / US-60.2 read side of independent review. Every query carries the
 * tenant and an explicit school-leaf predicate. A measure's current state is
 * derived from its latest review: an ended measure leaves the escalation list,
 * an extended one uses its new review-by and expiry, and an overdue or expired
 * measure with no review still escalates. Measures are never findings or
 * sanctions and are never returned by those lists.
 */

const MAX_MEASURE_PAGE = 100;
const SAFETY_DENIED_MESSAGE = 'Safety capability required';

type ReviewReader = Pick<PrismaService, 'conduct_measure_reviews'>;

export interface MeasureReviewState {
  latest: MeasureReviewFact | null;
  latestExtend: MeasureReviewFact | null;
}

const REVIEW_FACT_SELECT = {
  measure_id: true,
  decision: true,
  new_review_by: true,
  new_expires_at: true,
  reviewed_at: true,
} as const;

/**
 * Schools where the actor holds a current safety-authority assignment (the
 * independent-review pool). None at all is refused (403, deny by default).
 */
export async function safetySchools(
  prisma: Pick<PrismaService, 'conduct_safety_assignments'>,
  tenantId: string,
  actorId: string,
): Promise<string[]> {
  const rows = await prisma.conduct_safety_assignments.findMany({
    where: {
      tenant_id: tenantId,
      user_id: actorId,
      capability: CONDUCT_SAFETY_AUTHORITY_CAPABILITY,
      revoked_at: null,
    },
    select: { organization_id: true },
    take: MAX_MEASURE_PAGE,
  });
  if (rows.length === 0) throw new ForbiddenException(SAFETY_DENIED_MESSAGE);
  return [...new Set(rows.map((r) => r.organization_id))];
}

/** Latest review and latest extension per measure, in one tenant and school set. */
export async function loadReviewStates(
  client: ReviewReader,
  tenantId: string,
  organizationIds: readonly string[],
  measureIds: readonly string[],
): Promise<Map<string, MeasureReviewState>> {
  const states = new Map<string, MeasureReviewState>();
  if (measureIds.length === 0) return states;
  const where = {
    tenant_id: tenantId,
    organization_id: { in: [...organizationIds] },
    measure_id: { in: [...measureIds] },
  };
  const orderBy = [
    { measure_id: 'asc' as const },
    { reviewed_at: 'desc' as const },
    { id: 'desc' as const },
  ];
  const [latest, extensions] = await Promise.all([
    client.conduct_measure_reviews.findMany({
      where,
      orderBy,
      distinct: ['measure_id'],
      select: REVIEW_FACT_SELECT,
      take: measureIds.length, // distinct measure_id: one row per measure
    }),
    client.conduct_measure_reviews.findMany({
      where: { ...where, decision: 'extend' },
      orderBy,
      distinct: ['measure_id'],
      select: REVIEW_FACT_SELECT,
      take: measureIds.length, // distinct measure_id: one row per measure
    }),
  ]);
  for (const row of latest) {
    states.set(row.measure_id, { latest: row, latestExtend: null });
  }
  for (const row of extensions) {
    const entry = states.get(row.measure_id);
    if (entry) entry.latestExtend = row;
  }
  return states;
}

/** Current derived state of one measure. */
export function stateOf(
  row: Pick<MeasureRow, 'id' | 'review_by' | 'expires_at'>,
  states: Map<string, MeasureReviewState>,
): DerivedMeasureState {
  const entry = states.get(row.id);
  return deriveMeasureState(
    row,
    entry?.latest ?? null,
    entry?.latestExtend ?? null,
  );
}

/** Views of stored measures with their review-derived state at `now`. */
export async function withReviewState(
  client: ReviewReader,
  tenantId: string,
  organizationId: string,
  rows: readonly MeasureRow[],
  now: Date,
): Promise<ProtectiveMeasureView[]> {
  const states = await loadReviewStates(
    client,
    tenantId,
    [organizationId],
    rows.map((r) => r.id),
  );
  return rows.map((row) =>
    toReviewedMeasureView(row, stateOf(row, states), now),
  );
}

/**
 * Measures needing independent review in the actor's safety schools, oldest
 * due first, at most 100. Two bounded reads: never-reviewed measures whose
 * original review-by has passed, and reviewed measures that have not ended
 * (their due instant is derived from the latest review).
 */
export async function listMeasureEscalations(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  now: Date,
): Promise<ProtectiveMeasureView[]> {
  const schools = await safetySchools(prisma, tenantId, actorId);
  const scope = { tenant_id: tenantId, organization_id: { in: schools } };
  const [unreviewed, reviewed] = await Promise.all([
    prisma.conduct_protective_measures.findMany({
      where: {
        ...scope,
        review_by: { lte: now },
        conduct_measure_reviews: { none: {} },
      },
      orderBy: { review_by: 'asc' },
      take: MAX_MEASURE_PAGE,
    }),
    prisma.conduct_protective_measures.findMany({
      where: {
        ...scope,
        conduct_measure_reviews: { some: {}, none: { decision: 'end' } },
      },
      orderBy: { created_at: 'asc' },
      take: MAX_MEASURE_PAGE,
    }),
  ]);
  const byId = new Map<string, MeasureRow>();
  for (const row of [...unreviewed, ...reviewed]) byId.set(row.id, row);
  const rows = [...byId.values()];
  const states = await loadReviewStates(
    prisma,
    tenantId,
    schools,
    rows.map((r) => r.id),
  );
  return rows
    .map((row) => toReviewedMeasureView(row, stateOf(row, states), now))
    .filter((v) => v.status === 'review_overdue' || v.status === 'expired')
    .sort((a, b) => Date.parse(a.review_by) - Date.parse(b.review_by))
    .slice(0, MAX_MEASURE_PAGE);
}
