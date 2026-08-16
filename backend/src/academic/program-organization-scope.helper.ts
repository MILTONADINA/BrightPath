import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';

/** Resolve one canonical organization for program reads/writes. */
export async function resolveProgramOrganization(
  prisma: PrismaService,
  tenantId: string,
  requestedId?: string | null,
): Promise<string> {
  if (requestedId) {
    await assertOrganizationInTenant(prisma, tenantId, requestedId);
    return requestedId;
  }
  const eligible = await prisma.organizations.findMany({
    where: { tenant_id: tenantId, is_active: true },
    select: { id: true },
    orderBy: { id: 'asc' },
    take: 2,
  });
  if (eligible.length === 1) return eligible[0].id;
  throw new BadRequestException(
    eligible.length === 0
      ? 'Organization ID is required and could not be resolved.'
      : 'Organization ID is required when the tenant has multiple organizations.',
  );
}
