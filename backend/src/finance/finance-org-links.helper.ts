import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import { PrismaService } from '../prisma/prisma.service';

const PAGE_SIZE = 5000;

/** Complete linked-tenant exclusion set for the platform organization picker. */
export async function loadAllOrganizationTenantLinks(
  prisma: PrismaService,
  organizationId: string,
): Promise<Array<{ tenant_id: string }>> {
  const links: Array<{ id: string; tenant_id: string }> = [];
  let cursor: CreatedAtCursor | null = null;
  for (;;) {
    const page: Array<{ id: string; tenant_id: string }> =
      await prisma.organization_institutions.findMany({
        // INV-TRUTH-004: the exclusion set feeds a second tenant query; every
        // keyset page must be read before an institution can be called available.
        where: { organization_id: organizationId },
        select: { id: true, tenant_id: true },
        ...createdAtCursorArgs(cursor),
        orderBy: { id: 'asc' },
        take: PAGE_SIZE,
      });
    assertMaterializationWithinLimit(
      links.length,
      page.length,
      'organization tenant-link set',
    );
    links.push(...page);
    if (page.length < PAGE_SIZE) {
      return links.map(({ tenant_id }) => ({ tenant_id }));
    }
    cursor = { id: page[page.length - 1].id };
  }
}
