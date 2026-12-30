import {
  afterId,
  readLiveGrantPages,
} from '../../auth/role-grants/live-grant-pages.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { latestStaffExitAt } from './staff-exit-instant.helper';

const GRANT_PAGE = 100;

/**
 * Is the person still in this tenant? A role row, or an ACTIVE role grant in
 * effect now with no revocation fact (a grant-only member has no role row). A
 * named grant, which holds one capability or approver duty and no role, is not
 * membership. Narrowed for a staff exit: the exit removes role rows but leaves
 * grants, so a grant already made when it took effect is not proof. A grant
 * read that cannot reach a live row answers no: no name is shown without proof.
 * Every store is read under the tenant predicate (service_role bypasses RLS).
 */
export async function holdsTenantMembership(
  prisma: PrismaService,
  tenantId: string,
  personId: string,
): Promise<boolean> {
  const role = await prisma.user_roles.findFirst({
    where: { user_id: personId, tenant_id: tenantId },
    select: { id: true },
  });
  if (role) return true;
  const exitedAt = await latestStaffExitAt(prisma, tenantId, personId);
  const now = new Date();
  const grants = await readLiveGrantPages({
    cap: GRANT_PAGE,
    readPage: (after) =>
      prisma.access_grants.findMany({
        where: {
          tenant_id: tenantId,
          principal_id: personId,
          status: 'ACTIVE',
          role: { not: null },
          effective_from: { lte: now },
          OR: [{ effective_to: null }, { effective_to: { gt: now } }],
          ...(exitedAt ? { created_at: { gt: exitedAt } } : {}),
          ...afterId(after),
        },
        select: { id: true },
        orderBy: { id: 'asc' },
        take: GRANT_PAGE,
      }),
    keepLive: async (page) => {
      if (page.length === 0) return page;
      const revoked = await prisma.access_grant_revocations.findMany({
        where: {
          tenant_id: tenantId,
          grant_id: { in: page.map((g) => g.id) },
        },
        select: { grant_id: true },
        take: GRANT_PAGE,
      });
      const gone = new Set(revoked.map((r) => r.grant_id));
      return page.filter((g) => !gone.has(g.id));
    },
  });
  return grants.rows.length > 0;
}
