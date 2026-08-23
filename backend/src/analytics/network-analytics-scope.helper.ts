import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertActorScopedToOrganization } from '../common/organization-scope.helper';

/** Organization analytics must never fall back to platform-wide counts. */
export async function getScopedNetworkAnalytics(
  prisma: PrismaService,
  userId: string,
  organizationId: string,
) {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  const tenantId = profile?.tenant_id;
  if (!tenantId) throw new ForbiddenException('Tenant context is required');
  const organization = await prisma.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!organization) throw new ForbiddenException('Organization not found');
  await assertActorScopedToOrganization(
    prisma,
    tenantId,
    userId,
    organizationId,
    'that organization',
  );
  const [tenants, schools, totalStudents] = await Promise.all([
    prisma.tenants.count({ where: { id: tenantId } }),
    prisma.schools.count({
      where: { tenant_id: tenantId, organization_id: organizationId },
    }),
    prisma.students.count({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        current_status: 'active',
        deleted_at: null,
      },
    }),
  ]);
  return { tenants, schools, totalStudents };
}
