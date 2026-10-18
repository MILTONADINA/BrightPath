import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';

/** Read gate passes through the authoritative student/staff school relation. */
export async function listGatePassesInScope(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
  status?: string,
) {
  if (!scope || (!scope.tenantWide && scope.organizationIds.length === 0)) {
    return [];
  }
  const organizationPredicate = scope.tenantWide
    ? Prisma.empty
    : Prisma.sql`AND (
        s.organization_id IN (${Prisma.join(scope.organizationIds)})
        OR st.organization_id IN (${Prisma.join(scope.organizationIds)})
      )`;
  const statusPredicate = status
    ? Prisma.sql`AND gp.status = ${status}`
    : Prisma.empty;
  return prisma.$queryRaw(Prisma.sql`
    SELECT gp.*
    FROM gate_passes gp
    LEFT JOIN students s
      ON s.id = gp.student_id AND s.tenant_id = gp.tenant_id
    LEFT JOIN staff st
      ON st.id = gp.staff_id AND st.tenant_id = gp.tenant_id
    WHERE gp.tenant_id = ${tenantId}::uuid
      ${organizationPredicate}
      ${statusPredicate}
    ORDER BY gp.created_at DESC
    LIMIT 100
  `);
}

/** Prove a pass belongs to one school covered by the route-authorizing row. */
export async function assertGatePassInScope(
  prisma: PrismaService,
  tenantId: string,
  passId: string,
  scope: ActorOrganizationScope | undefined,
): Promise<void> {
  const rows = await prisma.$queryRaw<
    Array<{
      id: string;
      student_organization_id: string | null;
      staff_organization_id: string | null;
    }>
  >(Prisma.sql`
    SELECT gp.id,
           s.organization_id AS student_organization_id,
           st.organization_id AS staff_organization_id
    FROM gate_passes gp
    LEFT JOIN students s
      ON s.id = gp.student_id AND s.tenant_id = gp.tenant_id
    LEFT JOIN staff st
      ON st.id = gp.staff_id AND st.tenant_id = gp.tenant_id
    WHERE gp.id = ${passId}::uuid AND gp.tenant_id = ${tenantId}::uuid
    LIMIT 1
  `);
  const pass = rows[0];
  if (!pass) throw new NotFoundException('Gate pass not found');
  const organizations = new Set(
    [pass.student_organization_id, pass.staff_organization_id].filter(
      (value): value is string => Boolean(value),
    ),
  );
  if (organizations.size !== 1 && !scope?.tenantWide) {
    throw new NotFoundException('Gate pass not found');
  }
  assertScopeCoversOrganization(
    scope ?? { tenantWide: false, organizationIds: [] },
    organizations.size === 1 ? [...organizations][0] : null,
  );
}
