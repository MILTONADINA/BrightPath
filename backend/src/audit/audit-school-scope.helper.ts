import type { Prisma } from '@prisma/client';
import type { Request } from 'express';

import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';

/** Only the scope published by the route's authorizing guard may narrow reads. */
export function auditReadOrganizationScope(
  req: Request & { organizationScope?: ActorOrganizationScope },
): ActorOrganizationScope | undefined {
  return req.organizationScope;
}

/**
 * INV-TENANCY-002: subject-based security tables have no school column. Resolve
 * their subjects under tenant + school BEFORE listing, counting or paginating.
 * Unattributable subjects and missing authority never widen a school read.
 */
export async function securityAuditSubjectWhere(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
): Promise<{ user_id?: { in: string[] } }> {
  if (scope?.tenantWide) return {};
  const ids: string[] = [];
  if (!tenantId || !scope?.organizationIds.length)
    return { user_id: { in: ids } };
  let cursor: string | undefined;
  for (;;) {
    const rows = await prisma.profiles.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: { in: scope.organizationIds },
      },
      select: { id: true },
      orderBy: { id: 'asc' },
      take: 100,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    // INV-TRUTH-006: a school too large to enumerate is refused, never silently cut short.
    assertMaterializationWithinLimit(
      ids.length,
      rows.length,
      'security-audit subject scope',
    );
    ids.push(...rows.map((row) => row.id));
    if (rows.length < 100) break;
    cursor = rows[rows.length - 1].id;
  }
  return { user_id: { in: ids } };
}

/** audit_logs.school_id stores schools.id, NOT user_roles.organization_id. */
export async function auditSchoolWhere(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
): Promise<Prisma.audit_logsWhereInput> {
  if (scope?.tenantWide) return {};
  const organizations = scope?.organizationIds ?? [];
  const schools =
    tenantId && organizations.length
      ? await prisma.schools.findMany({
          where: {
            tenant_id: tenantId,
            organization_id: { in: organizations },
          },
          select: { id: true },
          take: organizations.length,
        })
      : [];
  return { school_id: { in: schools.map((school) => school.id) } };
}
