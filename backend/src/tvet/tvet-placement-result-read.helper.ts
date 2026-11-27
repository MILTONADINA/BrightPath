import { PrismaService } from '../prisma/prisma.service';
import { PlacementResultProjectionState } from './dto/placement-result.dto';
import {
  currentResultVersion,
  latestOutcome,
  loadResultPlacement,
  pendingAppealOn,
  ResultRowScope,
  resultRowWhere,
} from './tvet-placement-result-common.helper';
import { ActorOrganizationScope } from '../common/organization-scope.helper';

type Version = NonNullable<Awaited<ReturnType<typeof currentResultVersion>>>;

export interface PlacementResultProjection {
  state: PlacementResultProjectionState;
  result: Version | null;
}

/** The server-derived placement scope the projection reads under. */
export interface ProjectionScope {
  tenantId: string;
  organizationId: string;
  placementId: string;
}

const asRowScope = (q: ProjectionScope): ResultRowScope => ({
  id: q.placementId,
  tenantId: q.tenantId,
  organizationId: q.organizationId,
});

/**
 * Explains what the award/grade projection may read for one placement:
 * - none: nothing published (draft, disputed or never-decided placements,
 *   including a planned end date that passed with disputed logs: no outcome
 *   is ever derived from a date, so nothing exists to publish);
 * - outcome_unpublished: a newer FR-012 outcome than the latest published
 *   version exists and is not yet published;
 * - appeal_pending: an appeal against the latest version is open;
 * - published: the latest published version, safe to project.
 */
export async function explainPlacementResultProjection(
  prisma: PrismaService,
  q: ProjectionScope,
): Promise<PlacementResultProjection> {
  const p = asRowScope(q);
  const latest = await currentResultVersion(prisma, p);
  if (!latest) return { state: 'none', result: null };
  const outcome = await latestOutcome(prisma, p);
  if (outcome?.id !== latest.outcome_id) {
    return { state: 'outcome_unpublished', result: null };
  }
  if (await pendingAppealOn(prisma, p, latest.id)) {
    return { state: 'appeal_pending', result: null };
  }
  return { state: 'published', result: latest };
}

/**
 * feature-92 FR-013: the ONLY gate the separately governed award/grade
 * projection may use for a placement result. Returns the latest published
 * version with no pending appeal and no newer unpublished outcome; otherwise
 * null. It never reads industry_attachments.status, final_score or any date.
 */
export async function readProjectablePlacementResult(
  prisma: PrismaService,
  q: ProjectionScope,
): Promise<Version | null> {
  const projection = await explainPlacementResultProjection(prisma, q);
  return projection.state === 'published' ? projection.result : null;
}

/** HTTP read of the projection state, under the caller's school scope. */
export async function readPlacementResultProjection(
  prisma: PrismaService,
  tenantId: string,
  placementId: string,
  organizationScope: ActorOrganizationScope | undefined,
): Promise<PlacementResultProjection> {
  const p = await loadResultPlacement(
    prisma,
    tenantId,
    placementId,
    organizationScope,
  );
  return explainPlacementResultProjection(prisma, {
    tenantId,
    organizationId: p.organizationId,
    placementId: p.id,
  });
}

/** Bounded keyset page (at most 100) of the immutable version history, newest first. */
export async function listPlacementResultVersions(
  prisma: PrismaService,
  args: {
    tenantId: string;
    placementId: string;
    organizationScope: ActorOrganizationScope | undefined;
    limit?: number;
    beforeVersion?: number;
  },
) {
  const p = await loadResultPlacement(
    prisma,
    args.tenantId,
    args.placementId,
    args.organizationScope,
  );
  const take = Math.min(Math.max(args.limit ?? 25, 1), 100);
  const items = await prisma.placement_result_versions.findMany({
    where: {
      ...resultRowWhere(p),
      ...(args.beforeVersion ? { version_no: { lt: args.beforeVersion } } : {}),
    },
    orderBy: { version_no: 'desc' },
    take: take + 1,
  });
  const page = items.slice(0, take);
  const next = items.length > take ? page[page.length - 1].version_no : null;
  return { items: page, next_before_version: next };
}
