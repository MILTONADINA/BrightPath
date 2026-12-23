import type { PrismaService } from '../../prisma/prisma.service';

const PAGE = 25;
type Scope = { tenantId: string; organizationId: string };

async function names(prisma: PrismaService, tenantId: string, ids: string[]) {
  if (ids.length === 0) return new Map<string, string | null>();
  const rows = await prisma.profiles.findMany({
    where: { tenant_id: tenantId, id: { in: ids } },
    select: { id: true, full_name: true },
    take: ids.length,
  });
  return new Map(rows.map((row) => [row.id, row.full_name]));
}

const pageOf = <T extends { id: string }>(rows: T[]) => ({
  page: rows.slice(0, PAGE),
  next: rows.length > PAGE ? rows[PAGE - 1].id : null,
});

/** One keyset page of the school's purpose grants, each with its ending. */
export async function purposeGrantPage(
  prisma: PrismaService,
  scope: Scope,
  cursor?: string,
) {
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  const { page, next } = pageOf(
    await prisma.conduct_purpose_grants.findMany({
      where: { ...where, ...(cursor ? { id: { gt: cursor } } : {}) },
      orderBy: { id: 'asc' },
      take: PAGE + 1,
    }),
  );
  const ids = page.map((row) => row.id);
  const withdrawals = ids.length
    ? await prisma.conduct_purpose_withdrawals.findMany({
        where: { ...where, grant_id: { in: ids } },
        select: { grant_id: true },
        take: ids.length,
      })
    : [];
  const renewals = ids.length
    ? await prisma.conduct_purpose_grants.findMany({
        where: { ...where, renewed_from_id: { in: ids } },
        select: { renewed_from_id: true },
        take: ids.length,
      })
    : [];
  const withdrawn = new Set(withdrawals.map((row) => row.grant_id));
  const renewed = new Set(renewals.map((row) => row.renewed_from_id));
  const named = await names(
    prisma,
    scope.tenantId,
    page.map((row) => row.principal_id),
  );
  return {
    items: page.map((row) => ({
      id: row.id,
      principal_id: row.principal_id,
      principal_name: named.get(row.principal_id) ?? null,
      partition: row.partition,
      version: row.version,
      expires_at: row.expires_at,
      withdrawn: withdrawn.has(row.id),
      renewed: renewed.has(row.id),
    })),
    next,
  };
}

/** One keyset page of the assignments of the families the approver holds. */
export async function assignmentPage(
  prisma: PrismaService,
  scope: Scope,
  capabilities: string[],
  cursor?: string,
) {
  const { page, next } = pageOf(
    await prisma.conduct_safety_assignments.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        capability: { in: capabilities },
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: PAGE + 1,
    }),
  );
  const named = await names(
    prisma,
    scope.tenantId,
    page.map((row) => row.user_id),
  );
  return {
    items: page.map((row) => ({
      id: row.id,
      principal_id: row.user_id,
      principal_name: named.get(row.user_id) ?? null,
      capability: row.capability,
      version: row.version,
      revoked: row.revoked_at !== null,
    })),
    next,
  };
}
