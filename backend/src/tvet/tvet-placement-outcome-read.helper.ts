import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  TVET_PLACEMENT_READS_DEFAULT_PAGE,
  TVET_PLACEMENT_READS_MAX_PAGE,
  TvetPlacementOutcomeEvidenceRefDto,
  TvetPlacementOutcomeItemDto,
  TvetPlacementOutcomeListResponseDto,
  TvetPlacementReadsPageQueryDto,
} from './dto/tvet-placement-reads.dto';
import { PlacementOutcomeKind } from './dto/placement-outcome.dto';
import {
  assertPlacementCapability,
  PlacementGrantSource,
} from './tvet-placement-capability.guard';
import {
  loadResultPlacement,
  resultRowWhere,
} from './tvet-placement-result-common.helper';

export interface PlacementReadArgs {
  tenantId: string;
  actorId: string;
  /** Required: a missing scope fails closed (no school matches). */
  organizationScope: ActorOrganizationScope | undefined;
}

/** Page size clamp shared by the placement reads: default 25, at most 100. */
export function placementReadTake(limit: number | undefined): number {
  return Math.min(
    Math.max(limit ?? TVET_PLACEMENT_READS_DEFAULT_PAGE, 1),
    TVET_PLACEMENT_READS_MAX_PAGE,
  );
}

/**
 * Keyset predicate for newest-first (created_at desc, id desc) pages. The
 * cursor row is resolved under the same scoped predicate, so a cursor from
 * another placement, school or tenant is refused, never followed.
 */
export function keysetBefore(cursor: { id: string; created_at: Date }) {
  return {
    OR: [
      { created_at: { lt: cursor.created_at } },
      { created_at: cursor.created_at, id: { lt: cursor.id } },
    ],
  };
}

export const unknownCursor = () =>
  new BadRequestException('Unknown page cursor');

const isRecord = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);

/** Stored evidence_refs JSON -> typed refs; malformed entries are dropped, never invented. */
function evidenceRefsOf(
  json: Prisma.JsonValue,
): TvetPlacementOutcomeEvidenceRefDto[] {
  if (!Array.isArray(json)) return [];
  const refs: TvetPlacementOutcomeEvidenceRefDto[] = [];
  for (const r of json) {
    if (!isRecord(r) || typeof r.id !== 'string') continue;
    if (r.kind === 'log_entry' || r.kind === 'assessment_component') {
      refs.push({ kind: r.kind, id: r.id });
    }
  }
  return refs;
}

/**
 * feature-92 FR-012 / US-92.6: keyset page (at most 100) of a placement's
 * immutable outcome history, latest first, with supersession links.
 * Tenant + leaf-school + placement predicates on every query; authority is
 * placement.outcome.read in the placement's school (deny by default).
 */
export async function listPlacementOutcomes(
  prisma: PrismaService,
  grants: PlacementGrantSource,
  placementId: string,
  query: TvetPlacementReadsPageQueryDto,
  args: PlacementReadArgs,
): Promise<TvetPlacementOutcomeListResponseDto> {
  const p = await loadResultPlacement(
    prisma,
    args.tenantId,
    placementId,
    args.organizationScope,
  );
  await assertPlacementCapability(
    grants,
    {
      tenantId: args.tenantId,
      actorId: args.actorId,
      organizationId: p.organizationId,
    },
    'placement.outcome.read',
  );
  const where = resultRowWhere(p);
  let before = {};
  if (query.cursor) {
    const cursor = await prisma.placement_outcomes.findFirst({
      where: { ...where, id: query.cursor },
      select: { id: true, created_at: true },
    });
    if (!cursor) throw unknownCursor();
    before = keysetBefore(cursor);
  }
  const take = placementReadTake(query.limit);
  const rows = await prisma.placement_outcomes.findMany({
    where: { ...where, ...before },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take: take + 1,
    select: {
      id: true,
      placement_id: true,
      outcome_kind: true,
      base_version: true,
      reason: true,
      evidence_refs: true,
      schema_version: true,
      decided_by: true,
      intent_id: true,
      supersedes: true,
      created_at: true,
    },
  });
  const page = rows.slice(0, take);
  const data: TvetPlacementOutcomeItemDto[] = page.map((row) => ({
    ...row,
    outcome_kind: row.outcome_kind as PlacementOutcomeKind,
    evidence_refs: evidenceRefsOf(row.evidence_refs),
  }));
  return {
    data,
    next_cursor: rows.length > take ? page[page.length - 1].id : null,
  };
}
