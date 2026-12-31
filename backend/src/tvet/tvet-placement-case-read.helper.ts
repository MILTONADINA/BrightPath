import { NotFoundException } from '@nestjs/common';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { PlacementCaseListQueryDto } from './dto/placement-case.dto';
import { PlacementGrantSource } from './tvet-placement-capability.guard';
import { loadPlacementForCase } from './tvet-placement-case-scope.helper';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

const DEFAULT_PAGE = 20;
const MAX_PAGE = 100;
/** A case with more route decisions than this is far outside intended use. */
const MAX_ROUTES_PER_CASE = 100;

type ReadArgs = {
  tenantId: string;
  actorId: string;
  organizationScope?: ActorOrganizationScope;
};

/** Keyset page of a placement's cases, newest first (capability placement.case.read). */
export async function listPlacementCases(
  prisma: PrismaService,
  grants: PlacementGrantSource,
  placementId: string,
  query: PlacementCaseListQueryDto,
  args: ReadArgs,
) {
  const placement = await loadPlacementForCase(prisma, grants, {
    placementId,
    tenantId: args.tenantId,
    actorId: args.actorId,
    capability: 'placement.case.read',
    organizationScope: args.organizationScope,
  });
  const take = Math.min(query.limit ?? DEFAULT_PAGE, MAX_PAGE);
  const rows = await prisma.placement_cases.findMany({
    where: {
      tenant_id: args.tenantId,
      organization_id: placement.organizationId,
      placement_id: placementId,
    },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take: take + 1,
    ...callerCursorArgs(query.cursor),
  });
  const page = rows.slice(0, take);
  return {
    data: page,
    next_cursor: rows.length > take ? page[page.length - 1].id : null,
  };
}

/** One case with its bounded, ordered route history (capability placement.case.read). */
export async function readPlacementCase(
  prisma: PrismaService,
  grants: PlacementGrantSource,
  caseId: string,
  args: ReadArgs,
) {
  const found = await prisma.placement_cases.findFirst({
    where: { id: caseId, tenant_id: args.tenantId },
    select: { placement_id: true, organization_id: true },
  });
  if (!found) throw new NotFoundException('Placement case not found');
  const placement = await loadPlacementForCase(prisma, grants, {
    placementId: found.placement_id,
    tenantId: args.tenantId,
    actorId: args.actorId,
    capability: 'placement.case.read',
    organizationScope: args.organizationScope,
  });
  if (placement.organizationId !== found.organization_id) {
    throw new NotFoundException('Placement case not found');
  }
  const row = await prisma.placement_cases.findFirst({
    where: {
      id: caseId,
      tenant_id: args.tenantId,
      organization_id: placement.organizationId,
    },
    include: {
      routes: { orderBy: { created_at: 'asc' }, take: MAX_ROUTES_PER_CASE },
    },
  });
  if (!row) throw new NotFoundException('Placement case not found');
  return row;
}
