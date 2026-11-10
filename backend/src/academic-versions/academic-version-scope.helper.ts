import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import { ACADEMIC_VERSION_WRITE_ROLES } from './academic-version-intent.helper';

/**
 * Fail closed unless the caller holds a role row scoped to this school and the
 * school belongs to the caller's tenant. Every academic version read and write
 * starts here; the tenant and school predicates are repeated on each query.
 */
export async function assertAcademicVersionScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  organizationId: string,
): Promise<void> {
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    ACADEMIC_VERSION_WRITE_ROLES,
  );
  assertScopeCoversOrganization(scope, organizationId, 'that school');
  const school = await prisma.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!school) {
    throw new NotFoundException('academic.organization_not_found');
  }
}

/** Offset window for list endpoints; limit is capped at 100 by the DTO. */
export function pageWindow(page: number, limit: number) {
  return { skip: (page - 1) * limit, take: limit };
}
