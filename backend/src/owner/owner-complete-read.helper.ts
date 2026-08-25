import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import { PrismaService } from '../prisma/prisma.service';

const PAGE_SIZE = 100;

export interface OwnerSchoolRow {
  id: string;
  name: string;
  is_active: boolean | null;
  organization_id: string | null;
  principal_id: string | null;
}

interface PrincipalRoleRow {
  id: string;
  user_id: string;
  organization_id: string | null;
}

async function exhaustIdPages<T extends { id: string }>(
  read: (args: {
    cursor?: { id: string };
    skip?: number;
    take: number;
    orderBy: { id: 'asc' };
  }) => Promise<T[]>,
): Promise<T[]> {
  const all: T[] = [];
  let cursor: CreatedAtCursor | null = null;
  for (;;) {
    const page = await read({
      ...createdAtCursorArgs(cursor),
      take: PAGE_SIZE,
      orderBy: { id: 'asc' },
    });
    assertMaterializationWithinLimit(
      all.length,
      page.length,
      'owner completeness read',
    );
    all.push(...page);
    if (page.length < PAGE_SIZE) return all;
    cursor = { id: page[page.length - 1].id };
  }
}

/** Complete input for organization de-duplication on owner dashboards. */
export async function loadAllOwnerSchools(
  prisma: PrismaService,
  tenantId: string,
  search?: string,
  organizationId?: string,
  authorizedOrganizationIds?: string[],
): Promise<OwnerSchoolRow[]> {
  // INV-TRUTH-004: the organization reduction is authoritative only after a
  // short page proves the tenant school scan is complete.
  const schools = await exhaustIdPages((page) =>
    prisma.schools.findMany({
      // prisma-scan-allow-unbounded: `...page` supplies take:100 plus the
      // stable cursor; INV-TRUTH-004 requires following every page here.
      where: {
        tenant_id: tenantId,
        ...(organizationId
          ? { organization_id: organizationId }
          : authorizedOrganizationIds
            ? { organization_id: { in: authorizedOrganizationIds } }
            : {}),
        ...(search
          ? { name: { contains: search, mode: 'insensitive' as const } }
          : {}),
      },
      select: {
        id: true,
        name: true,
        is_active: true,
        organization_id: true,
        principal_id: true,
      },
      ...page,
    }),
  );
  return schools.sort((left, right) => left.name.localeCompare(right.name));
}

/** Complete role input before selecting one principal for each organization. */
export function loadAllPrincipalRoles(
  prisma: PrismaService,
  tenantId: string,
  organizationIds: string[],
): Promise<PrincipalRoleRow[]> {
  // INV-TRUTH-004: duplicate school-scoped grants may span any number of rows;
  // a fixed cap before the organization Map silently omitted later principals.
  return exhaustIdPages((page) =>
    prisma.user_roles.findMany({
      // prisma-scan-allow-unbounded: `...page` supplies take:100 plus the
      // stable cursor; INV-TRUTH-004 requires following every page here.
      where: {
        tenant_id: tenantId,
        organization_id: { in: organizationIds },
        role: 'principal',
      },
      select: { id: true, user_id: true, organization_id: true },
      ...page,
    }),
  );
}
