import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  NO_STAFF_ORGANIZATION_SCOPE,
  staffOrganizationScopeWhere,
  staffTenantRelationWhere,
} from '../staff/staff-organization-scope.helper';
import type {
  TenancyLifecycleTransferCandidatesPageDto,
  TenancyLifecycleTransferCandidatesQueryDto,
} from './dto/staff-transfer.dto';
import { loadTenantNode } from './school-move.helper';

/**
 * Feature 36 FR-017a: the source school's staff, keyset by id, with only what
 * names a person in a list. The school is looked up under the caller's tenant
 * first, so another tenant's school answers like one that does not exist.
 */
export async function findTransferCandidates(
  prisma: PrismaService,
  tenantId: string,
  organizationScope: ActorOrganizationScope | undefined,
  query: TenancyLifecycleTransferCandidatesQueryDto,
): Promise<TenancyLifecycleTransferCandidatesPageDto> {
  const school = await loadTenantNode(
    prisma,
    tenantId,
    query.organizationId,
    'Source school',
  );
  const take = query.limit ?? 25;
  const contains = query.search && {
    contains: query.search,
    mode: 'insensitive' as const,
  };
  const rows = await prisma.staff.findMany({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      ...staffTenantRelationWhere(
        tenantId,
        staffOrganizationScopeWhere(
          organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
          school.id,
        ),
      ),
      ...(query.after && { id: { gt: query.after } }),
      ...(contains && {
        OR: [{ staff_number: contains }, { profiles: { full_name: contains } }],
      }),
    },
    select: {
      id: true,
      staff_number: true,
      profiles: { select: { full_name: true } },
    },
    orderBy: { id: 'asc' },
    take: take + 1,
  });
  const items = rows.slice(0, take);
  return {
    items,
    next_cursor: rows.length > take ? items[items.length - 1].id : null,
    pagination: 'LIVE_KEYSET',
  };
}
