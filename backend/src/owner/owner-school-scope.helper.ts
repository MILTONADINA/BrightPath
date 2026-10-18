import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Resolve an owner-facing organization selector into the canonical school
 * profiles it contains. A group root contains profiles paired to its direct
 * `type=school` leaves; a standalone/leaf organization contains its own paired
 * profile. The tenant predicates are repeated on both sides because Prisma's
 * service-role connection bypasses RLS.
 */
export async function ownerSchoolScopeWhere(
  prisma: PrismaService,
  organizationId: string,
  tenantId: string,
): Promise<Prisma.schoolsWhereInput> {
  const organization = await prisma.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
    select: { id: true, type: true },
  });
  if (!organization) throw new NotFoundException('Organization not found');

  if (organization.type === 'group') {
    return {
      tenant_id: tenantId,
      organizations: {
        is: {
          tenant_id: tenantId,
          parent_organization_id: organization.id,
          type: 'school',
        },
      },
    };
  }

  return { tenant_id: tenantId, organization_id: organization.id };
}
