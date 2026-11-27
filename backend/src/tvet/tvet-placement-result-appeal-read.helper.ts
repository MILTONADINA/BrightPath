import { PrismaService } from '../prisma/prisma.service';
import {
  TvetPlacementReadsPageQueryDto,
  TvetPlacementResultAppealItemDto,
  TvetPlacementResultAppealListResponseDto,
} from './dto/tvet-placement-reads.dto';
import {
  assertPlacementCapability,
  PlacementGrantSource,
} from './tvet-placement-capability.guard';
import {
  keysetBefore,
  PlacementReadArgs,
  placementReadTake,
  unknownCursor,
} from './tvet-placement-outcome-read.helper';
import {
  loadResultPlacement,
  resultRowWhere,
} from './tvet-placement-result-common.helper';

/**
 * feature-92 FR-013 / US-92.6: keyset page (at most 100) of the appeals
 * against a placement's published result versions, newest first. An appeal
 * is pending while no result version names it (the resolution appends the
 * superseding version), so each row carries `pending` and the resolving
 * version id. Tenant + leaf-school + placement predicates on every query;
 * authority is placement.result.appeal.read (deny by default).
 */
export async function listPlacementResultAppeals(
  prisma: PrismaService,
  grants: PlacementGrantSource,
  placementId: string,
  query: TvetPlacementReadsPageQueryDto,
  args: PlacementReadArgs,
): Promise<TvetPlacementResultAppealListResponseDto> {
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
    'placement.result.appeal.read',
  );
  const where = resultRowWhere(p);
  let before = {};
  if (query.cursor) {
    const cursor = await prisma.placement_result_appeals.findFirst({
      where: { ...where, id: query.cursor },
      select: { id: true, created_at: true },
    });
    if (!cursor) throw unknownCursor();
    before = keysetBefore(cursor);
  }
  const take = placementReadTake(query.limit);
  const rows = await prisma.placement_result_appeals.findMany({
    where: { ...where, ...before },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take: take + 1,
    select: {
      id: true,
      placement_id: true,
      result_version_id: true,
      grounds: true,
      opened_by: true,
      intent_id: true,
      created_at: true,
    },
  });
  const page = rows.slice(0, take);
  const resolutions = page.length
    ? await prisma.placement_result_versions.findMany({
        where: { ...where, appeal_id: { in: page.map((a) => a.id) } },
        select: { id: true, appeal_id: true },
        // appeal_id is unique per tenant, so at most one version per appeal.
        take: page.length,
      })
    : [];
  const resolvedBy = new Map<string, string>(
    resolutions.map((v): [string, string] => [v.appeal_id as string, v.id]),
  );
  const data: TvetPlacementResultAppealItemDto[] = page.map((appeal) => {
    const resolved = resolvedBy.get(appeal.id) ?? null;
    return {
      ...appeal,
      pending: resolved === null,
      resolved_by_version_id: resolved,
    };
  });
  return {
    data,
    next_cursor: rows.length > take ? page[page.length - 1].id : null,
  };
}
