import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

/** INV-TENANCY-009 operational leaf predicate shared by admissions/workers. */
export function operationalSchoolWhere(
  tenantId: string,
  organizationId?: string,
): Prisma.organizationsWhereInput {
  return {
    tenant_id: tenantId,
    ...(organizationId ? { id: organizationId } : {}),
    is_active: true,
    NOT: { type: 'group' },
    schools: { is: { tenant_id: tenantId, is_active: true } },
    OR: [
      { parent_organization_id: null },
      {
        organizations: {
          is: {
            tenant_id: tenantId,
            type: 'group',
            parent_organization_id: null,
            is_active: true,
          },
        },
      },
    ],
  };
}

export async function operationalSchoolExists(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
): Promise<boolean> {
  const school = await prisma.organizations.findFirst({
    where: operationalSchoolWhere(tenantId, organizationId),
    select: { id: true },
  });
  return Boolean(school);
}
